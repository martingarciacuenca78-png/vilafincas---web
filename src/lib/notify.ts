import type { Lead } from "./lead";
import { agencyEmails, esc, sendEmail } from "./email";

/** A partir de esta puntuación el contacto se marca como caliente. */
export const CALIENTE = 80;

/**
 * Avisa por email a la agencia de un nuevo contacto (Resend).
 * Sin dominio verificado, Resend solo deja enviar desde onboarding@resend.dev
 * y únicamente al email con el que se creó la cuenta.
 */
export async function notifyNewLead(lead: Lead, puntuacion: number): Promise<void> {
  const to = agencyEmails();
  if (to.length === 0) return;
  const tel = lead.telefono.replace(/^\+?34/, "");
  const rows: [string, string][] = [
    ["Nombre", lead.nombre], ["Teléfono", lead.telefono], ["Email", lead.email],
    ["Vivienda", lead.tipo], ["Zona", `${lead.municipio} (${lead.cp})`],
    ["Quiere vender", lead.plazo], ["¿Anunciada?", lead.anunciada], ["Interés", `${puntuacion}/100`],
  ];
  const caliente = puntuacion >= CALIENTE;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
${caliente ? `<p style="background:#fde8e1;color:#9a2b0c;padding:10px 14px;border-radius:8px;margin:0 0 12px"><b>🔥 Contacto caliente:</b> llámale hoy, mejor en la próxima hora.</p>` : ""}
<h2 style="margin:0 0 12px">Nuevo propietario quiere valorar su vivienda</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#666">${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>
<p style="margin-top:16px"><a href="tel:+34${esc(tel)}">Llamar ahora</a> · <a href="https://wa.me/34${esc(tel)}">Escribir por WhatsApp</a></p>
</div>`;
  await sendEmail({
    to, replyTo: lead.email, html,
    subject: `${caliente ? "🔥 CALIENTE · " : ""}Nuevo contacto: ${lead.nombre} · ${lead.municipio} · ${lead.plazo}`,
  });
}
