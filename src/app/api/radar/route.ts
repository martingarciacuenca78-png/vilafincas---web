import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { agencyEmails, esc, sendEmail, siteUrl } from "@/lib/email";
import { analizar, type AnuncioDetectado, type ConsultaDetectada, type EmailPortal } from "@/lib/radar";

type DB = ReturnType<typeof supabaseAdmin>;

function autorizado(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || !got) return false;
  const a = Buffer.from(secret), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Recibe un email de un portal (desde el script de Gmail) y lo convierte en anuncios del radar o en un comprador del CRM. */
export async function POST(req: Request) {
  if (!autorizado(req)) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!supabaseReady()) return Response.json({ error: "Supabase no configurado" }, { status: 503 });
  let b: Partial<EmailPortal>;
  try { b = await req.json(); } catch { return Response.json({ error: "JSON no válido" }, { status: 400 }); }
  const e: EmailPortal = {
    messageId: String(b.messageId ?? "").slice(0, 200), from: String(b.from ?? "").slice(0, 300), subject: String(b.subject ?? "").slice(0, 500),
    html: typeof b.html === "string" ? b.html.slice(0, 500_000) : undefined, text: typeof b.text === "string" ? b.text.slice(0, 150_000) : undefined,
  };
  if (!e.messageId) return Response.json({ error: "Falta messageId" }, { status: 400 });
  const db = supabaseAdmin();

  // Cada email solo se procesa una vez.
  const { error: dupErr } = await db.from("radar_emails").insert({ message_id: e.messageId, remitente: e.from, asunto: e.subject });
  if (dupErr?.code === "23505") return Response.json({ ok: true, duplicado: true });
  if (dupErr) {
    console.error("[radar] ¿falta el SQL 0011?", dupErr.code, dupErr.message);
    return Response.json({ error: "Falta activar el radar (SQL 0011)", codigo: dupErr.code }, { status: 500 });
  }

  const r = analizar(e);
  let resumen = "Sin anuncios ni consultas reconocibles", nuevos = 0, bajadas = 0;
  if (r.tipo === "alerta") ({ nuevos, bajadas, resumen } = await guardarAnuncios(db, r.anuncios));
  if (r.tipo === "consulta") resumen = await guardarConsulta(db, r.consulta);
  await db.from("radar_emails").update({ tipo: r.tipo, nuevos, bajadas, resumen: resumen.slice(0, 500) }).eq("message_id", e.messageId);
  return Response.json({ ok: true, tipo: r.tipo, nuevos, bajadas });
}

async function guardarAnuncios(db: DB, anuncios: AnuncioDetectado[]) {
  const { data: previos } = await db.from("radar_anuncios").select("id,portal,portal_id,precio,bajadas,estado,titulo")
    .in("portal_id", anuncios.map((a) => a.portal_id));
  const mapa = new Map((previos ?? []).map((p) => [`${p.portal}:${p.portal_id}`, p]));
  const nuevosA: AnuncioDetectado[] = [];
  const bajadasA: { a: AnuncioDetectado; antes: number }[] = [];
  for (const a of anuncios) {
    const p = mapa.get(`${a.portal}:${a.portal_id}`);
    if (!p) {
      const { error } = await db.from("radar_anuncios").insert(a);
      if (!error) nuevosA.push(a);
      continue;
    }
    const fila: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (a.precio && p.precio && a.precio < p.precio) {
      Object.assign(fila, { precio: a.precio, precio_anterior: p.precio, bajadas: (p.bajadas ?? 0) + 1 });
      // Un anuncio descartado vuelve a la lista si baja de precio: el propietario tiene prisa.
      if (p.estado === "descartado") fila.estado = "nuevo";
      bajadasA.push({ a, antes: p.precio });
    }
    if (!p.titulo && a.titulo) fila.titulo = a.titulo;
    await db.from("radar_anuncios").update(fila).eq("id", p.id);
  }
  // Una sola tarea por email para no llenar la lista de Hoy.
  const partes: string[] = [];
  if (nuevosA.length) partes.push(`${nuevosA.length} anuncio${nuevosA.length > 1 ? "s" : ""} nuevo${nuevosA.length > 1 ? "s" : ""}`);
  if (bajadasA.length) partes.push(`${bajadasA.length} bajada${bajadasA.length > 1 ? "s" : ""} de precio`);
  if (partes.length) {
    const detalle = [
      ...nuevosA.map((a) => `• ${a.titulo ?? "Anuncio"}${a.municipio ? ` (${a.municipio})` : ""}${a.precio ? ` · ${a.precio.toLocaleString("es-ES")} €` : ""} · ${a.url}`),
      ...bajadasA.map(({ a, antes }) => `• ⬇ ${a.titulo ?? "Anuncio"}: ${antes.toLocaleString("es-ES")} → ${a.precio!.toLocaleString("es-ES")} € · ${a.url}`),
    ].join("\n");
    await db.from("tareas").insert({
      titulo: `Radar: ${partes.join(" y ")} de particulares`, detalle: `${detalle}\n\nGestiónalos en ${siteUrl()}/panel/radar`.slice(0, 4000),
      vence_at: new Date(Date.now() + 3 * 3600_000).toISOString(), prioridad: bajadasA.length ? "alta" : "normal", creado_por: "Radar",
    });
  }
  return { nuevos: nuevosA.length, bajadas: bajadasA.length, resumen: partes.join(" y ") || `${anuncios.length} anuncios ya conocidos` };
}

async function guardarConsulta(db: DB, c: ConsultaDetectada): Promise<string> {
  // ¿Es sobre uno de nuestros pisos? Por referencia o por el enlace del portal guardado en la ficha.
  let piso: { id: string; titulo: string } | null = null;
  if (c.referencia) {
    const { data } = await db.from("pisos").select("id,titulo").ilike("ref", c.referencia).maybeSingle();
    piso = data;
  }
  const { error } = await db.from("mensajes").insert({
    nombre: c.nombre, telefono: c.telefono, email: c.email, mensaje: c.mensaje, motivo: /visit/i.test(c.mensaje ?? "") ? "visita" : "info",
    piso_id: piso?.id ?? null, piso_titulo: piso?.titulo ?? (c.referencia ? `Ref. ${c.referencia}` : null),
    consentimiento: true, origen: `portal:${c.portal}`, notas: `Consulta recibida por email desde ${c.portal}.`,
  });
  if (error) {
    console.error("[radar] consulta no guardada", error.code, error.message);
    return `Consulta de ${c.nombre} NO guardada (${error.code})`;
  }
  const to = agencyEmails();
  if (to.length) {
    const tel = c.telefono;
    await sendEmail({
      to, subject: `Comprador de ${c.portal}: ${c.nombre}${piso ? ` · ${piso.titulo}` : ""}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px"><h2>Nuevo comprador desde ${esc(c.portal)}</h2>
<p><b>${esc(c.nombre)}</b> · ${esc(tel || "sin teléfono")} · ${esc(c.email || "sin email")}</p>
${c.mensaje ? `<p>«${esc(c.mensaje)}»</p>` : ""}${tel ? `<p><a href="tel:+34${esc(tel)}">Llamar</a> · <a href="https://wa.me/34${esc(tel)}">WhatsApp</a></p>` : ""}
<p>Ya está en el CRM con la tarea «Responder».</p></div>`,
    }).catch(() => false);
  }
  return `Comprador ${c.nombre} (${c.telefono || c.email}) añadido al CRM`;
}
