import type { SupabaseClient } from "@supabase/supabase-js";
import { agencyEmails, esc, sendEmail, siteUrl } from "./email";
import { cruces, pisosEnVenta } from "./cruce-data";
import { CITA_COLS, TIPOS_CITA, fechaCorta, horaMadrid, inicioDia, type Cita, type Tarea } from "./crm";

/**
 * Recordatorio diario (lo llama el cron de las 9:00): citas de hoy y tareas vencidas y de hoy.
 * - A la agencia (LEAD_NOTIFY_EMAIL): todas, agrupadas por persona.
 * - A cada persona del equipo: las suyas, solo si hay dominio verificado en Resend (LEAD_FROM_EMAIL).
 */
export async function recordatoriosTareas(db: SupabaseClient): Promise<number> {
  const { data, error } = await db.from("tareas").select("id,titulo,vence_at,prioridad,asignado_a,contacto_id,detalle")
    .is("hecha_at", null).lt("vence_at", inicioDia(1)).order("vence_at").limit(500);
  if (error) {
    if (error.code !== "PGRST205" && error.code !== "42P01") console.error("[recordatorios] error", error.code, error.message);
    return 0; // CRM aún no activado
  }
  const tareas = (data ?? []) as Tarea[];
  const { data: cd } = await db.from("citas").select(CITA_COLS).gte("inicio_at", inicioDia(0)).lt("inicio_at", inicioDia(1))
    .eq("estado", "pendiente").order("inicio_at");
  const citas = (cd ?? []) as Cita[];
  // Pisos publicados en las últimas 24 h que encajan con compradores.
  let cruceHtml = "";
  try {
    const desde = new Date(Date.now() - 86_400_000).toISOString();
    const nuevos = (await pisosEnVenta(db)).filter((p) => p.publicado_at && p.publicado_at >= desde);
    const cs = nuevos.length ? await cruces(db, { pisos: nuevos }) : [];
    if (cs.length) {
      cruceHtml = `<h3 style="margin:0 0 6px">🏠 Pisos nuevos que encajan con compradores (${cs.length})</h3><ul style="padding-left:18px">${cs.slice(0, 30).map(({ comprador: c, piso: p, e }) =>
        `<li style="margin:0 0 8px"><a href="${siteUrl()}/panel/contactos/${c.id}">${esc(c.nombre)}</a> ← <b>${esc(p.titulo)}</b> (${esc(p.municipio)}) · ${e.puntos}%</li>`).join("")}</ul>
<p style="color:#666">Ábrelo en el CRM para enviárselo por WhatsApp con un toque.</p>`;
    }
  } catch (e) {
    console.error("[recordatorios] cruce", e);
  }
  if (tareas.length === 0 && citas.length === 0 && !cruceHtml) return 0;

  const [{ data: us }, { data: cs }] = await Promise.all([
    db.from("usuarios").select("id,nombre,email,activo"),
    db.from("contactos").select("id,nombre").in("id", [...new Set([...tareas, ...citas].map((t) => t.contacto_id).filter(Boolean))] as string[]),
  ]);
  const usuarios = new Map((us ?? []).map((u) => [u.id, u]));
  const contactos = new Map((cs ?? []).map((c) => [c.id, c.nombre]));
  const ahora = new Date().toISOString();

  const fila = (t: Tarea) => {
    const late = t.vence_at < ahora;
    const c = t.contacto_id ? contactos.get(t.contacto_id) : null;
    return `<li style="margin:0 0 8px">${t.prioridad === "alta" ? "🔥 " : ""}<b>${esc(t.titulo)}</b>${c ? ` · <a href="${siteUrl()}/panel/contactos/${t.contacto_id}">${esc(c)}</a>` : ""}
<br><span style="color:${late ? "#b3261e" : "#666"}">${late ? "Vencida · " : ""}${fechaCorta.format(new Date(t.vence_at))}</span></li>`;
  };
  const filaCita = (c: Cita) => {
    const k = c.contacto_id ? contactos.get(c.contacto_id) : null;
    const quien = c.usuario_id ? usuarios.get(c.usuario_id)?.nombre : null;
    return `<li style="margin:0 0 8px"><b>${horaMadrid.format(new Date(c.inicio_at))}</b> ${TIPOS_CITA[c.tipo]?.icon ?? ""} ${esc(c.titulo)}${k ? ` · <a href="${siteUrl()}/panel/contactos/${c.contacto_id}">${esc(k)}</a>` : ""}${c.lugar ? ` · 📍 ${esc(c.lugar)}` : ""}${quien ? ` · 👤 ${esc(quien)}` : ""}</li>`;
  };
  const bloqueCitas = (cs: Cita[]) => cs.length ? `<h3 style="margin:0 0 6px">📅 Citas de hoy (${cs.length})</h3><ul style="padding-left:18px">${cs.map(filaCita).join("")}</ul>` : "";
  const html = (titulo: string, lista: Tarea[], grupos: Map<string, Tarea[]> | undefined, cs: Cita[]) => `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
<h2 style="margin:0 0 12px">${titulo}</h2>
${bloqueCitas(cs)}
${grupos ? cruceHtml : ""}
${lista.length === 0 ? "" : grupos
    ? [...grupos].map(([nombre, ts]) => `<h3 style="margin:16px 0 6px">${esc(nombre)} (${ts.length})</h3><ul style="padding-left:18px">${ts.map(fila).join("")}</ul>`).join("")
    : `<ul style="padding-left:18px">${lista.map(fila).join("")}</ul>`}
<p style="margin-top:16px"><a href="${siteUrl()}/panel/hoy">Abrir el CRM</a></p></div>`;

  const vencidas = tareas.filter((t) => t.vence_at < ahora).length;
  const asunto = (n: number, v: number, nc: number) =>
    ([nc ? `📅 ${nc} cita${nc > 1 ? "s" : ""}` : null, n ? `⏰ ${n} tarea${n > 1 ? "s" : ""}${v ? ` (${v} vencida${v > 1 ? "s" : ""})` : ""}` : null].filter(Boolean).join(" · ") || "🏠 Pisos nuevos para tus compradores") + (n || nc ? " hoy" : "");

  // A la agencia, agrupado por persona.
  const grupos = new Map<string, Tarea[]>();
  for (const t of tareas) {
    const k = (t.asignado_a && usuarios.get(t.asignado_a)?.nombre) || "Sin asignar";
    grupos.set(k, [...(grupos.get(k) ?? []), t]);
  }
  const to = agencyEmails();
  if (to.length) await sendEmail({ to, subject: asunto(tareas.length, vencidas, citas.length), html: html("Agenda del equipo para hoy", tareas, grupos, citas) });

  // A cada persona, si se puede enviar a cualquier dirección.
  if (process.env.LEAD_FROM_EMAIL) {
    for (const [id, u] of usuarios) {
      if (!u.activo || to.includes(u.email)) continue;
      const mias = tareas.filter((t) => t.asignado_a === id);
      const misCitas = citas.filter((c) => c.usuario_id === id);
      if (mias.length || misCitas.length) {
        await sendEmail({
          to: [u.email], subject: asunto(mias.length, mias.filter((t) => t.vence_at < ahora).length, misCitas.length),
          html: html(`Buenos días, ${esc(u.nombre)}`, mias, undefined, misCitas),
        });
      }
    }
  }
  return tareas.length + citas.length;
}
