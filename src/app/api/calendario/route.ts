import { supabaseAdmin } from "@/lib/db";
import { CITA_COLS, TIPOS_CITA, icsFecha, type Cita } from "@/lib/crm";
import { siteUrl } from "@/lib/email";

/** Calendario privado (iCal) de cada persona: sus citas y las que no tienen a nadie asignado. ?t=<cal_token> */
export async function GET(request: Request) {
  const t = new URL(request.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(t)) return new Response("No encontrado", { status: 404 });
  const db = supabaseAdmin();
  const { data: u } = await db.from("usuarios").select("id,nombre,activo").eq("cal_token", t).maybeSingle();
  if (!u?.activo) return new Response("No encontrado", { status: 404 });
  const desde = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const { data } = await db.from("citas").select(CITA_COLS).gte("inicio_at", desde).neq("estado", "cancelada")
    .or(`usuario_id.eq.${u.id},usuario_id.is.null`).order("inicio_at").limit(1000);
  const citas = (data ?? []) as Cita[];
  const ids = [...new Set(citas.map((c) => c.contacto_id).filter(Boolean))] as string[];
  const { data: cs } = ids.length ? await db.from("contactos").select("id,nombre,telefono").in("id", ids) : { data: [] };
  const cmap = new Map((cs ?? []).map((c) => [c.id, c]));

  const f = icsFecha;
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const fold = (line: string) => line.match(/.{1,70}/gu)?.join("\r\n ") ?? line;
  const lineas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vilafincas//CRM//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(`Vilafincas · ${u.nombre}`)}`, "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
  ];
  for (const c of citas) {
    const k = c.contacto_id ? cmap.get(c.contacto_id) : null;
    const desc = [k ? `Cliente: ${k.nombre}${k.telefono ? ` (${k.telefono})` : ""}` : null, c.notas, k ? `${siteUrl()}/panel/contactos/${k.id}` : null]
      .filter(Boolean).join("\n");
    lineas.push(
      "BEGIN:VEVENT", `UID:${c.id}@vilafincas`, `DTSTAMP:${f(new Date().toISOString())}`, `DTSTART:${f(c.inicio_at)}`, `DTEND:${f(c.fin_at)}`,
      fold(`SUMMARY:${esc(`${TIPOS_CITA[c.tipo]?.icon ?? ""} ${c.titulo}`.trim())}`),
      ...(c.lugar ? [fold(`LOCATION:${esc(c.lugar)}`)] : []),
      ...(desc ? [fold(`DESCRIPTION:${esc(desc)}`)] : []),
      `STATUS:${c.estado === "pendiente" ? "CONFIRMED" : "TENTATIVE"}`,
      "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Cita en 30 minutos", "END:VALARM",
      "END:VEVENT",
    );
  }
  lineas.push("END:VCALENDAR");
  return new Response(lineas.join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300", "Content-Disposition": 'inline; filename="vilafincas.ics"' },
  });
}
