import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { getPisoWeb } from "@/lib/pisos-data";
import { lugarTxt } from "@/lib/pisos";
import { ajustesPiloto, anotar, avisarReserva, cuando, huecosLibres } from "@/lib/reservas";
import { SITE } from "@/lib/site";

const NO = { huecos: [] as string[], activo: false };

/** Huecos libres de los próximos 14 días. */
export async function GET() {
  if (!supabaseReady()) return Response.json(NO);
  const db = supabaseAdmin();
  const a = await ajustesPiloto(db);
  if (!a?.reservas) return Response.json(NO);
  return Response.json({ activo: true, duracion: a.duracion, huecos: await huecosLibres(db, a) }, { headers: { "Cache-Control": "no-store" } });
}

/** Reserva una visita a un piso o una valoración a domicilio. Entra directamente en la agenda del CRM. */
export async function POST(request: Request) {
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return Response.json({ error: "Petición no válida." }, { status: 400 }); }
  const t = (k: string, n: number) => String(b[k] ?? "").trim().slice(0, n);
  const nombre = t("nombre", 120), telefono = t("telefono", 20).replace(/\s/g, ""), email = t("email", 200), tipo = b.tipo === "valoracion" ? "valoracion" : "visita";
  if (t("web", 50)) return Response.json({ ok: true, token: null }); // campo trampa para robots
  if (!nombre) return Response.json({ error: "Escribe tu nombre." }, { status: 400 });
  if (!/^(\+34)?[6789]\d{8}$/.test(telefono)) return Response.json({ error: "Escribe un teléfono válido." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ error: "Escribe un email válido." }, { status: 400 });
  if (b.consentimiento !== true) return Response.json({ error: "Necesitamos tu consentimiento para reservar." }, { status: 400 });
  if (!supabaseReady()) return Response.json({ error: "Las reservas aún no están conectadas." }, { status: 503 });

  const db = supabaseAdmin();
  const a = await ajustesPiloto(db);
  if (!a?.reservas) return Response.json({ error: `Ahora no se puede reservar por la web. Llámanos al ${SITE.telefono}.` }, { status: 503 });
  const piso = tipo === "visita" ? await getPisoWeb(t("piso", 120)) : null;
  if (tipo === "visita" && (!piso || piso.ejemplo || piso.estado !== "publicado")) return Response.json({ error: "Esta vivienda ya no admite visitas." }, { status: 409 });
  const inicio = new Date(t("inicio", 40));
  // Solo valen los huecos que ofrecemos: así nadie reserva a las 3 de la mañana.
  if (isNaN(+inicio) || !(await huecosLibres(db, a)).includes(inicio.toISOString())) return Response.json({ error: "Esa hora se acaba de ocupar. Elige otra.", ocupado: true }, { status: 409 });

  const direccion = t("direccion", 200);
  const lugar = piso ? lugarTxt(piso) : direccion || null;
  const titulo = piso ? `Visita: ${piso.titulo}` : `Valoración a domicilio${direccion ? `: ${direccion}` : ""}`;
  const fin = new Date(+inicio + a.duracion * 60_000);
  const { data, error } = await db.rpc("reservar_cita", {
    p_nombre: nombre, p_tel: telefono, p_email: email, p_tipo: tipo, p_piso: piso?.id ?? null, p_inicio: inicio.toISOString(), p_fin: fin.toISOString(),
    p_lugar: lugar, p_notas: null, p_titulo: titulo.slice(0, 200),
  });
  const r = data?.[0] as { token: string | null; contacto_id: string; motivo: string | null } | undefined;
  if (error || !r) {
    console.error("[reservas]", error?.code, error?.message);
    return Response.json({ error: "No hemos podido reservar. Inténtalo de nuevo." }, { status: 500 });
  }
  if (!r.token) {
    return r.motivo === "ocupado"
      ? Response.json({ error: "Esa hora se acaba de ocupar. Elige otra.", ocupado: true }, { status: 409 })
      : Response.json({ error: `No podemos aceptar más reservas por aquí. Llámanos al ${SITE.telefono}.` }, { status: 429 });
  }
  const cita = { token: r.token, tipo, titulo, inicio_at: inicio.toISOString(), fin_at: fin.toISOString(), lugar };
  await anotar(db, tipo === "visita" ? "reserva_visita" : "reserva_valoracion", `${nombre} reservó «${titulo}» para el ${cuando(cita.inicio_at)}`, { contacto_id: r.contacto_id, piso_id: piso?.id });
  await avisarReserva(cita, { nombre, telefono, email, contactoId: r.contacto_id });
  return Response.json({ ok: true, token: r.token, inicio: cita.inicio_at });
}
