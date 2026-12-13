/** Envío de emails con Resend. Devuelve true si Resend lo aceptó. */
export async function sendEmail(opts: {
  to: string[]; subject: string; html: string; replyTo?: string; from?: string; headers?: Record<string, string>;
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || opts.to.length === 0) return false;
  const from = opts.from || process.env.LEAD_FROM_EMAIL || "VILAFINCAS <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: opts.to, reply_to: opts.replyTo, subject: opts.subject, html: opts.html, headers: opts.headers }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) console.error("[email] Resend falló", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Emails de la agencia (LEAD_NOTIFY_EMAIL, separados por comas). */
export const agencyEmails = () => (process.env.LEAD_NOTIFY_EMAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const siteUrl = () => (process.env.SITE_URL || "https://vilafincas-web.vercel.app").replace(/\/$/, "");
