import type { Lead } from "./lead";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Avisa por email a la agencia de un nuevo contacto (Resend).
 * Sin dominio verificado, Resend solo deja enviar desde onboarding@resend.dev
 * y únicamente al email con el que se creó la cuenta.
 */
export async function notifyNewLead(
  lead: Lead, puntuacion: number,
  extra?: { origen: string; metros: number | null; resumen: string },
): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.LEAD_NOTIFY_EMAIL;
  if (!key || !to) return;
  const from = process.env.LEAD_FROM_EMAIL || "VILAFINCAS <onboarding@resend.dev>";
  const tel = lead.telefono.replace(/^\+?34/, "");
  const rows: [string, string][] = [
    ["Nombre", lead.nombre], ["Teléfono", lead.telefono], ["Email", lead.email || "(no lo dio)"],
    ["Vivienda", lead.tipo], ["Zona", `${lead.municipio} (${lead.cp || "sin CP"})`],
    ["Quiere vender", lead.plazo], ["¿Anunciada?", lead.anunciada], ["Interés", `${puntuacion}/100`],
    ...(extra ? ([["Metros", extra.metros ? `${extra.metros} m²` : "No los sabe"], ["Resumen del chat", extra.resumen || "-"], ["Origen", extra.origen]] as [string, string][]) : []),
  ];
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
<h2 style="margin:0 0 12px">Nuevo propietario quiere valorar su vivienda</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#666">${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>
<p style="margin-top:16px"><a href="tel:+34${esc(tel)}">Llamar ahora</a> · <a href="https://wa.me/34${esc(tel)}">Escribir por WhatsApp</a></p>
</div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()), ...(lead.email ? { reply_to: lead.email } : {}), subject: `${extra ? "Asistente IA" : "Nuevo contacto"}: ${lead.nombre} · ${lead.municipio} · ${lead.plazo}`, html }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) console.error("[leads] aviso por email falló", res.status, (await res.text()).slice(0, 300));
}
