import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE } from "./site";
import { agencyEmails, esc, sendEmail, siteUrl } from "./email";
import { CALIENTE } from "./notify";

/**
 * Seguimiento automático por email a los propietarios que dejan sus datos en /vender.
 * Solo escribe a quien nos ha pedido una valoración y aceptado que le contactemos (no hay emails en frío).
 * Cada email lleva enlace de baja; si el propietario se da de baja o avanza a valoración, se para.
 */

export type LeadSeg = {
  id: string; created_at: string; nombre: string; email: string; municipio: string; tipo: string; plazo: string;
  estado: string; puntuacion: number; telefono: string; baja_token: string; seguimiento_baja: boolean;
  email_bienvenida_at: string | null; email_dia2_at: string | null; email_dia7_at: string | null;
};
export const SEG_COLUMNS =
  "id,created_at,nombre,email,municipio,tipo,plazo,estado,puntuacion,telefono,baja_token,seguimiento_baja,email_bienvenida_at,email_dia2_at,email_dia7_at";

export type Paso = "bienvenida" | "dia2" | "dia7";
const COLUMNA: Record<Paso, keyof LeadSeg> = { bienvenida: "email_bienvenida_at", dia2: "email_dia2_at", dia7: "email_dia7_at" };
const DIA = 24 * 60 * 60 * 1000;

/**
 * Los emails a propietarios solo se activan con un dominio propio verificado en Resend (LEAD_FROM_EMAIL):
 * sin él, Resend no permite escribir a nadie más que al dueño de la cuenta.
 * SEGUIMIENTO_EMAILS=off los apaga del todo.
 */
export const seguimientoActivo = () => !!process.env.LEAD_FROM_EMAIL && process.env.SEGUIMIENTO_EMAILS !== "off";

const nombrePila = (n: string) => n.trim().split(/\s+/)[0] ?? "";

function plantilla(l: LeadSeg, cuerpo: string): string {
  const tel = process.env.AGENCIA_TELEFONO || SITE.telefono;
  const baja = `${siteUrl()}/baja?t=${l.baja_token}`;
  return `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#1d1d1f;max-width:560px">
${cuerpo}
<p style="margin-top:24px">Un saludo,<br><b>Equipo VILAFINCAS</b><br>Viladecans · Barcelona${tel ? `<br>📞 <a href="tel:${esc(tel.replace(/\s/g, ""))}">${esc(tel)}</a>` : ""}</p>
<p style="margin-top:28px;font-size:12px;color:#888">Recibes este email porque pediste una valoración de tu vivienda en VILAFINCAS.
Si no quieres más emails, <a href="${baja}" style="color:#888">date de baja aquí</a>.</p>
</div>`;
}

export function contenido(paso: Paso, l: LeadSeg): { subject: string; html: string } {
  const n = esc(nombrePila(l.nombre));
  const zona = esc(l.municipio === "Otro municipio" ? "tu zona" : l.municipio);
  const vivienda = esc(l.tipo.toLowerCase());
  if (paso === "bienvenida") {
    return {
      subject: "Hemos recibido tu solicitud de valoración",
      html: plantilla(l, `<p>Hola ${n},</p>
<p>Gracias por confiar en VILAFINCAS. Hemos recibido tu solicitud para valorar tu ${vivienda} en ${zona}.</p>
<p><b>Qué pasa ahora:</b></p>
<ol>
<li>Te llamaremos en horario laboral para conocer tu vivienda y resolver tus dudas.</li>
<li>Estudiamos los precios reales de venta en tu zona (no solo lo que piden los anuncios).</li>
<li>Te damos una valoración clara y sin compromiso.</li>
</ol>
<p>Si prefieres que te llamemos a una hora concreta, responde a este email y nos adaptamos.</p>`),
    };
  }
  if (paso === "dia2") {
    return {
      subject: `${nombrePila(l.nombre)}, ¿cuándo te va bien que hablemos?`,
      html: plantilla(l, `<p>Hola ${n},</p>
<p>Hace un par de días nos pediste valorar tu vivienda en ${zona} y todavía no hemos podido hablar contigo.</p>
<p>Responde a este email con el día y la hora que mejor te vayan, y te llamamos entonces. Son 10 minutos.</p>
<p>Si ya no te interesa, no pasa nada: puedes ignorar este mensaje.</p>`),
    };
  }
  return {
    subject: `3 cosas que conviene saber antes de vender en ${l.municipio === "Otro municipio" ? "tu zona" : l.municipio}`,
    html: plantilla(l, `<p>Hola ${n},</p>
<p>Por si estás valorando vender tu ${vivienda}, te dejamos tres consejos que vemos cada semana:</p>
<ol>
<li><b>El precio de salida lo es casi todo.</b> Un piso que sale caro pasa semanas sin visitas y acaba vendiéndose por menos.</li>
<li><b>Ten los papeles listos:</b> nota simple, certificado energético y últimos recibos de IBI y comunidad. Ahorra semanas al final.</li>
<li><b>Las primeras fotos cuentan.</b> Luz natural, orden y pocas cosas a la vista: es lo primero que ven los compradores.</li>
</ol>
<p>Cuando quieras, te preparamos la valoración sin compromiso. Solo tienes que responder a este email.</p>`),
  };
}

/** Qué email toca ahora a este contacto, o null si ninguno. Como mucho uno por pasada. */
export function pasoPendiente(l: LeadSeg, ahora = Date.now()): Paso | null {
  if (l.seguimiento_baja) return null;
  if (!["nuevo", "contactado"].includes(l.estado)) return null; // ya en valoración, exclusiva o descartado
  const edad = ahora - new Date(l.created_at).getTime();
  if (edad > 14 * DIA) return null; // no reactivamos contactos antiguos
  if (!l.email_bienvenida_at && edad < DIA) return "bienvenida";
  if (!l.email_dia2_at && edad >= 2 * DIA && edad < 6 * DIA && l.estado === "nuevo") return "dia2";
  if (!l.email_dia7_at && edad >= 7 * DIA) return "dia7";
  return null;
}

export async function enviarPaso(db: SupabaseClient, l: LeadSeg, paso: Paso): Promise<boolean> {
  const { subject, html } = contenido(paso, l);
  const ok = await sendEmail({
    to: [l.email], subject, html,
    replyTo: agencyEmails()[0],
    headers: { "List-Unsubscribe": `<${siteUrl()}/baja?t=${l.baja_token}>` },
  });
  if (ok) {
    const { error } = await db.from("leads").update({ [COLUMNA[paso]]: new Date().toISOString() }).eq("id", l.id);
    if (error) console.error("[seguimiento] no se pudo marcar el envío", error.code, error.message);
  }
  return ok;
}

/** Resumen diario para la agencia: calientes sin llamar y contactos que llevan más de 24 h sin atender. */
export async function resumenAgencia(leads: LeadSeg[], ahora = Date.now()): Promise<number> {
  const pendientes = leads.filter((l) => l.estado === "nuevo" && (l.puntuacion >= CALIENTE || ahora - new Date(l.created_at).getTime() > DIA));
  const to = agencyEmails();
  if (pendientes.length === 0 || to.length === 0) return 0;
  pendientes.sort((a, b) => b.puntuacion - a.puntuacion);
  const horas = (l: LeadSeg) => Math.round((ahora - new Date(l.created_at).getTime()) / 3_600_000);
  const fila = (l: LeadSeg) => {
    const tel = l.telefono.replace(/^\+?34/, "");
    return `<tr><td>${l.puntuacion >= CALIENTE ? "🔥" : ""}</td><td><b>${esc(l.nombre)}</b><br><span style="color:#666">${esc(l.tipo)} · ${esc(l.municipio)} · ${esc(l.plazo)}</span></td>
<td><a href="tel:+34${esc(tel)}">${esc(tel)}</a><br><a href="https://wa.me/34${esc(tel)}">WhatsApp</a></td><td style="color:#666">hace ${horas(l) < 48 ? `${horas(l)} h` : `${Math.round(horas(l) / 24)} días`}</td></tr>`;
  };
  const calientes = pendientes.filter((l) => l.puntuacion >= CALIENTE).length;
  await sendEmail({
    to,
    subject: `${calientes ? `🔥 ${calientes} caliente${calientes > 1 ? "s" : ""} · ` : ""}${pendientes.length} propietario${pendientes.length > 1 ? "s" : ""} por llamar hoy`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
<h2 style="margin:0 0 8px">Llamadas pendientes de hoy</h2>
<p style="margin:0 0 12px;color:#444">Contactos en estado <b>Nuevo</b>. Cuando hables con uno, cámbialo a <b>Contactado</b> en el panel y dejará de salir aquí.</p>
<table cellpadding="8" style="border-collapse:collapse">${pendientes.map(fila).join("")}</table>
<p style="margin-top:16px"><a href="${siteUrl()}/panel">Abrir el panel de contactos</a></p>
</div>`,
  });
  return pendientes.length;
}
