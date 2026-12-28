import type { SupabaseClient } from "@supabase/supabase-js";
import { fechaCorta, googleCalUrl, madridToISO, isoToMadridLocal, sumaDias } from "./crm";
import { agencyEmails, esc, sendEmail, siteUrl } from "./email";
import { SITE } from "./site";

/** Ajustes del piloto automático (tabla piloto_ajustes, se editan en /panel/piloto). */
export type AjustesPiloto = {
  reservas: boolean; enviar_pisos: boolean; recordar: boolean; opinion: boolean; dias: number[];
  manana_de: string; manana_a: string; tarde_de: string; tarde_a: string; duracion: number; cada: number; antelacion_h: number; a_la_vez: number;
  cerrados: string[];
};
export async function ajustesPiloto(db: SupabaseClient): Promise<AjustesPiloto | null> {
  const { data, error } = await db.from("piloto_ajustes").select("*").maybeSingle();
  if (error) {
    if (error.code !== "PGRST205" && error.code !== "42P01") console.error("[piloto] ajustes", error.code, error.message);
    return null; // falta el SQL 0015
  }
  return data as AjustesPiloto | null;
}

/** ¿Podemos escribir a los clientes? Hace falta un dominio propio verificado en Resend. */
export const emailClientes = () => !!process.env.LEAD_FROM_EMAIL && !!process.env.RESEND_API_KEY;

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
type Tramo = { inicio_at: string; fin_at: string };

const FIJOS = new Set(["01-01", "01-06", "05-01", "06-24", "08-15", "09-11", "10-12", "11-01", "12-06", "12-08", "12-25", "12-26"]);
/** Festivos de Cataluña (AAAA-MM-DD). Los locales y las vacaciones se ponen a mano en «Días cerrados». */
export function esFestivo(dia: string): boolean {
  if (FIJOS.has(dia.slice(5))) return true;
  // Domingo de Pascua (algoritmo gregoriano anónimo): Viernes Santo y Lunes de Pascua.
  const y = Number(dia.slice(0, 4)), a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  const pascua = `${y}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
  return dia === sumaDias(pascua, -2) || dia === sumaDias(pascua, 1);
}

/** Huecos libres según el horario, la antelación mínima y las citas que ya hay. */
export function calcularHuecos(a: AjustesPiloto, ocupadas: Tramo[], ahora: number, diasVista = 14): string[] {
  const hoy = isoToMadridLocal(new Date(ahora).toISOString()).slice(0, 10);
  const oc = ocupadas.map((c) => [Date.parse(c.inicio_at), Date.parse(c.fin_at)]);
  const out: string[] = [];
  for (let i = 0; i <= diasVista; i++) {
    const dia = sumaDias(hoy, i);
    const sem = new Date(`${dia}T12:00:00Z`).getUTCDay() || 7;
    if (!a.dias.includes(sem) || esFestivo(dia) || a.cerrados.includes(dia)) continue;
    for (const [de, h] of [[a.manana_de, a.manana_a], [a.tarde_de, a.tarde_a]]) {
      for (let m = min(de); m + a.duracion <= min(h); m += a.cada) {
        const iso = madridToISO(`${dia}T${hhmm(m)}`);
        if (!iso) continue;
        const t = Date.parse(iso), f = t + a.duracion * 60_000;
        if (t < ahora + a.antelacion_h * 3_600_000) continue;
        if (oc.filter(([x, y]) => x < f && y > t).length >= a.a_la_vez) continue;
        out.push(iso);
      }
    }
  }
  return out;
}

export async function huecosLibres(db: SupabaseClient, a: AjustesPiloto): Promise<string[]> {
  const ahora = Date.now();
  const { data } = await db.from("citas").select("inicio_at,fin_at").eq("estado", "pendiente")
    .gt("fin_at", new Date(ahora).toISOString()).lt("inicio_at", new Date(ahora + 16 * 86_400_000).toISOString()).limit(2000);
  return calcularHuecos(a, (data ?? []) as Tramo[], ahora);
}

export async function anotar(db: SupabaseClient, accion: string, texto: string, ids: { contacto_id?: string | null; piso_id?: string | null } = {}) {
  const { error } = await db.from("piloto_log").insert({ accion, texto: texto.slice(0, 400), contacto_id: ids.contacto_id ?? null, piso_id: ids.piso_id ?? null });
  if (error) console.error("[piloto] log", error.code, error.message);
}

export const cuando = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(iso));
export const boton = (href: string, txt: string, claro = false) =>
  `<a href="${esc(href)}" style="display:inline-block;margin:4px 8px 4px 0;padding:13px 22px;border-radius:999px;font-weight:700;text-decoration:none;${claro ? "border:1.5px solid #18151d;color:#18151d" : "background:#ff681d;color:#18151d"}">${esc(txt)}</a>`;

/** Marco común de los emails a clientes. */
export function carta(cuerpo: string, pie = ""): string {
  const tel = SITE.telefono;
  return `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#18151d;max-width:560px">
${cuerpo}
<p style="margin-top:26px">Un saludo,<br><b>Equipo Vilafincas</b><br>${esc(SITE.direccion ?? SITE.ciudad)}${tel ? `<br><a href="tel:+34${esc(tel.replace(/\s/g, ""))}">${esc(tel)}</a>` : ""}</p>
${pie ? `<p style="margin-top:26px;font-size:12px;color:#777">${pie}</p>` : ""}</div>`;
}

export type CitaWeb = { token: string; tipo: string; titulo: string; inicio_at: string; fin_at: string; lugar: string | null };

/** Confirmación al cliente (si hay dominio) y aviso a la agencia (siempre). */
export async function avisarReserva(c: CitaWeb, q: { nombre: string; telefono: string; email: string; contactoId: string }) {
  const enlace = `${siteUrl()}/cita/${c.token}`;
  const to = agencyEmails();
  await Promise.allSettled([
    to.length ? sendEmail({
      to, replyTo: q.email, subject: `Reserva web: ${c.titulo} · ${fechaCorta.format(new Date(c.inicio_at))}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px"><h2 style="margin:0 0 10px">${esc(c.titulo)}</h2>
<p><b>${esc(cuando(c.inicio_at))}</b>${c.lugar ? `<br>${esc(c.lugar)}` : ""}</p>
<p>${esc(q.nombre)} · <a href="tel:${esc(q.telefono)}">${esc(q.telefono)}</a> · ${esc(q.email)}</p>
<p>Ya está en la agenda. <a href="${siteUrl()}/panel/contactos/${q.contactoId}">Abrir la ficha</a></p></div>`,
    }) : false,
    emailClientes() ? sendEmail({
      to: [q.email], replyTo: to[0], subject: `Tu cita con Vilafincas: ${cuando(c.inicio_at)}`,
      html: carta(`<p>Hola ${esc(q.nombre.split(" ")[0])},</p><p>Tu cita está reservada:</p>
<p style="font-size:19px"><b>${esc(cuando(c.inicio_at))}</b><br>${esc(c.titulo)}${c.lugar ? `<br><span style="font-size:15px;color:#555">${esc(c.lugar)}</span>` : ""}</p>
<p>${boton(googleCalUrl({ ...c, notas: null }), "Añadir al calendario")}${boton(enlace, "Ver o anular la cita", true)}</p>
<p>Si surge algún imprevisto por nuestra parte, te llamamos.</p>`),
    }) : false,
  ]);
}
