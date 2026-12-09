import type { Lead } from "./lead";
import { MOTIVOS, type Mensaje } from "./mensaje";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Avisa por email a la agencia de un nuevo contacto (Resend).
 * Sin dominio verificado, Resend solo deja enviar desde onboarding@resend.dev
 * y únicamente al email con el que se creó la cuenta.
 */
export async function notifyNewLead(lead: Lead, puntuacion: number): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.LEAD_NOTIFY_EMAIL;
  if (!key || !to) return;
  const from = process.env.LEAD_FROM_EMAIL || "VILAFINCAS <onboarding@resend.dev>";
  const tel = lead.telefono.replace(/^\+?34/, "");
  const rows: [string, string][] = [
    ["Nombre", lead.nombre], ["Teléfono", lead.telefono], ["Email", lead.email],
    ["Vivienda", lead.tipo], ["Zona", `${lead.municipio} (${lead.cp})`],
    ["Quiere vender", lead.plazo], ["¿Anunciada?", lead.anunciada], ["Interés", `${puntuacion}/100`],
  ];
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
<h2 style="margin:0 0 12px">Nuevo propietario quiere valorar su vivienda</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#666">${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>
<p style="margin-top:16px"><a href="tel:+34${esc(tel)}">Llamar ahora</a> · <a href="https://wa.me/34${esc(tel)}">Escribir por WhatsApp</a></p>
</div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()), reply_to: lead.email, subject: `Nuevo contacto: ${lead.nombre} · ${lead.municipio} · ${lead.plazo}`, html }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) console.error("[leads] aviso por email falló", res.status, (await res.text()).slice(0, 300));
}

/** Avisa por email a la agencia de un mensaje de un comprador. */
export async function notifyNewMensaje(m: Mensaje, piso: string | null, pisoPath: string | null): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.LEAD_NOTIFY_EMAIL;
  if (!key || !to) return;
  const from = process.env.LEAD_FROM_EMAIL || "VILAFINCAS <onboarding@resend.dev>";
  const tel = m.telefono.replace(/^\+?34/, "");
  const rows: [string, string][] = [
    ["Nombre", m.nombre], ["Teléfono", m.telefono], ["Email", m.email], ["Motivo", MOTIVOS[m.motivo]],
    ...(piso ? [["Piso", piso] as [string, string]] : []), ["Mensaje", m.mensaje || "(sin mensaje)"],
  ];
  const site = process.env.SITE_URL || "https://vilafincas-web.vercel.app";
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
<h2 style="margin:0 0 12px">${m.motivo === "visita" ? "Petición de visita" : "Nuevo mensaje de un comprador"}</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#666;vertical-align:top">${k}</td><td><b>${esc(v).replace(/\n/g, "<br>")}</b></td></tr>`).join("")}</table>
<p style="margin-top:16px"><a href="tel:+34${esc(tel)}">Llamar ahora</a> · <a href="https://wa.me/34${esc(tel)}">Escribir por WhatsApp</a>${pisoPath ? ` · <a href="${site}${pisoPath}">Ver el piso</a>` : ""}</p>
</div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()), reply_to: m.email, subject: `${MOTIVOS[m.motivo]}: ${m.nombre}${piso ? ` · ${piso}` : ""}`, html }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) console.error("[contacto] aviso por email falló", res.status, (await res.text()).slice(0, 300));
}
