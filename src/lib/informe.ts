import type { SupabaseClient } from "@supabase/supabase-js";
import { agencyEmails, esc, sendEmail, siteUrl } from "./email";
import { CALIENTE } from "./notify";
import type { LeadSeg } from "./seguimiento";

const DIA = 24 * 60 * 60 * 1000;
const ESTADO_TXT: Record<string, string> = {
  nuevo: "Sin llamar", contactado: "Contactados", valoracion: "En valoración", exclusiva: "Exclusiva firmada", descartado: "Descartados",
};

/** ¿Es lunes en Madrid? El informe semanal sale los lunes con el resumen diario. */
export const esLunesMadrid = (d = new Date()) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Madrid" }).format(d) === "Mon";

/** Informe semanal de marketing para la agencia: contactos de la semana, de dónde vienen y en qué punto están. */
export async function informeSemanal(db: SupabaseClient, leads: LeadSeg[], ahora = Date.now()): Promise<boolean> {
  const to = agencyEmails();
  if (to.length === 0) return false;
  const edad = (l: LeadSeg) => ahora - new Date(l.created_at).getTime();
  const semana = leads.filter((l) => edad(l) < 7 * DIA);
  const anterior = leads.filter((l) => edad(l) >= 7 * DIA && edad(l) < 14 * DIA).length;
  const calientes = semana.filter((l) => l.puntuacion >= CALIENTE).length;
  const sinLlamar = leads.filter((l) => l.estado === "nuevo" && edad(l) > DIA).length;
  const bajas = semana.filter((l) => l.seguimiento_baja).length;

  const porZona = new Map<string, number>();
  for (const l of semana) porZona.set(l.municipio, (porZona.get(l.municipio) ?? 0) + 1);
  const porEstado = new Map<string, number>();
  for (const l of leads) porEstado.set(l.estado, (porEstado.get(l.estado) ?? 0) + 1);

  const { count: mensajes } = await db.from("mensajes").select("id", { count: "exact", head: true })
    .gte("created_at", new Date(ahora - 7 * DIA).toISOString());

  const dif = semana.length - anterior;
  const tendencia = dif === 0 ? "igual que la semana anterior" : `${dif > 0 ? "+" : ""}${dif} frente a la semana anterior (${anterior})`;
  const li = (k: string, v: number | string) => `<tr><td style="color:#555">${esc(k)}</td><td style="text-align:right"><b>${v}</b></td></tr>`;
  const consejo = sinLlamar > 0
    ? `Hay <b>${sinLlamar}</b> propietario${sinLlamar > 1 ? "s" : ""} esperando una llamada desde hace más de 24 h. Llamar pronto es lo que más ventas consigue.`
    : semana.length === 0
      ? "Esta semana no ha entrado ningún propietario. Publicar en redes los tres días previstos y pedir reseñas en Google ayuda a que lleguen más."
      : "Todos los contactos están atendidos. ¡Buen trabajo!";

  return sendEmail({
    to,
    subject: `Informe semanal: ${semana.length} propietario${semana.length === 1 ? "" : "s"} nuevo${semana.length === 1 ? "" : "s"}${calientes ? ` (🔥 ${calientes})` : ""}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:560px">
<h2 style="margin:0 0 4px">Informe semanal de marketing</h2>
<p style="margin:0 0 16px;color:#555">Últimos 7 días · VILAFINCAS</p>
<p style="font-size:28px;margin:0"><b>${semana.length}</b> propietarios nuevos</p>
<p style="margin:4px 0 16px;color:#555">${tendencia}</p>
<table cellpadding="6" style="border-collapse:collapse;width:100%">
${li("🔥 Calientes", calientes)}
${li("Mensajes de la web (contacto y pisos)", mensajes ?? 0)}
${li("Se dieron de baja de los emails", bajas)}
</table>
${porZona.size ? `<h3 style="margin:20px 0 6px">De dónde vienen</h3><table cellpadding="6" style="border-collapse:collapse;width:100%">${[...porZona].sort((a, b) => b[1] - a[1]).map(([k, v]) => li(k, v)).join("")}</table>` : ""}
<h3 style="margin:20px 0 6px">Cómo van (últimos 30 días)</h3>
<table cellpadding="6" style="border-collapse:collapse;width:100%">${["nuevo", "contactado", "valoracion", "exclusiva", "descartado"].map((e) => li(ESTADO_TXT[e], porEstado.get(e) ?? 0)).join("")}</table>
<p style="margin-top:20px;padding:12px 14px;background:#f4efe8;border-radius:8px">${consejo}</p>
<p style="margin-top:16px"><a href="${siteUrl()}/panel">Abrir el panel de contactos</a></p>
</div>`,
  });
}
