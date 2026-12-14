"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

const NECESIDADES = { vender: "Vender", comprar: "Comprar", otro: "Otra cosa" } as const;
type Nec = keyof typeof NECESIDADES;

async function enviar(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "No hemos podido enviar tus datos.");
  return data;
}
const telOk = (t: string) => /^(\+34)?[6789]\d{8}$/.test(t.replace(/\s/g, ""));

/** «Que me llamen»: para quien llega por un enlace de recomendación y no quiere hacer la valoración. */
export function RecomendadoForm({ codigo, quien }: { codigo: string | null; quien: string | null }) {
  const [d, setD] = useState({ necesidad: "vender" as Nec, nombre: "", telefono: "", email: "", mensaje: "", consentimiento: false });
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.nombre.trim()) return setErr("Escribe tu nombre.");
    if (!telOk(d.telefono)) return setErr("Escribe un teléfono válido.");
    if (!d.consentimiento) return setErr("Necesitamos tu consentimiento para contactarte.");
    setErr("");
    setSending(true);
    try {
      await enviar("/api/referido", { ...d, ref: codigo });
      setDone(true);
      (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq?.("track", "Lead", { content_name: "referido" });
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "No hemos podido enviar tus datos.");
    } finally {
      setSending(false);
    }
  }

  if (done)
    return (
      <div className="ok" role="status">
        <div className="big">¡Gracias, {d.nombre.trim().split(" ")[0]}!</div>
        <p>Te llamamos en menos de 24 horas{quien ? `. Y gracias a ${quien} por recomendarnos` : ""}.</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="cform">
      <div className="q">¿Qué necesitas?</div>
      <div className="opts" aria-label="Qué necesitas">
        {(Object.keys(NECESIDADES) as Nec[]).map((k) => (
          <button key={k} type="button" className="opt" aria-pressed={d.necesidad === k} onClick={() => set({ necesidad: k })}>{NECESIDADES[k]}</button>
        ))}
      </div>
      <label className="f" htmlFor="r-nom">Nombre</label>
      <input id="r-nom" type="text" autoComplete="name" value={d.nombre} onChange={(e) => set({ nombre: e.target.value })} />
      <div className="two">
        <div><label className="f" htmlFor="r-tel">Teléfono</label>
          <input id="r-tel" type="tel" autoComplete="tel" value={d.telefono} onChange={(e) => set({ telefono: e.target.value })} /></div>
        <div><label className="f" htmlFor="r-mail">Email (opcional)</label>
          <input id="r-mail" type="email" autoComplete="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></div>
      </div>
      <label className="f" htmlFor="r-msg">¿Algo que debamos saber? (opcional)</label>
      <textarea id="r-msg" rows={3} maxLength={1500} value={d.mensaje} onChange={(e) => set({ mensaje: e.target.value })} />
      <label className="chk">
        <input type="checkbox" checked={d.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
        <span>Acepto la <Link href="/privacidad">política de privacidad</Link> y que VILAFINCAS me contacte por teléfono, WhatsApp o email{quien ? `, y que sepa que he llegado recomendado por ${quien}` : ""}.</span>
      </label>
      <div className="err" role="alert">{err}</div>
      <button type="submit" className="btn full" disabled={sending}>{sending ? "Enviando…" : "Quiero que me llaméis"}</button>
    </form>
  );
}

/** Alta pública en el programa: devuelve el enlace personal para compartir. */
export function RecomiendaForm() {
  const [d, setD] = useState({ nombre: "", telefono: "", email: "", consentimiento: false });
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [res, setRes] = useState<{ enlace: string | null; texto?: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.nombre.trim()) return setErr("Escribe tu nombre.");
    if (!telOk(d.telefono)) return setErr("Escribe un teléfono válido.");
    if (!d.consentimiento) return setErr("Necesitas aceptar las condiciones y la política de privacidad.");
    setErr("");
    setSending(true);
    try {
      setRes(await enviar("/api/recomienda", d));
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "No hemos podido darte de alta.");
    } finally {
      setSending(false);
    }
  }

  if (res && !res.enlace)
    return (
      <div className="ok" role="status">
        <div className="big">¡Gracias, {d.nombre.trim().split(" ")[0]}!</div>
        <p>Ya te teníamos en nuestra agenda. Te enviamos tu enlace personal por WhatsApp en unas horas.</p>
      </div>
    );
  if (res?.enlace)
    return (
      <div className="ref-ok" role="status">
        <div className="big">¡Ya tienes tu enlace!</div>
        <p>Compártelo con quien quiera vender o comprar. Si llegan por él y cerramos la operación, te llevas la recompensa.</p>
        <div className="ref-link"><code>{res.enlace}</code></div>
        <a className="btn full wa" href={`https://wa.me/?text=${encodeURIComponent(res.texto ?? res.enlace)}`} target="_blank" rel="noreferrer">💬 Compartir por WhatsApp</a>
        <button type="button" className="btn ghost full" style={{ marginTop: 10 }}
          onClick={() => { navigator.clipboard?.writeText(res.enlace!); setCopiado(true); }}>{copiado ? "Copiado ✓" : "Copiar enlace"}</button>
        <p className="ref-small">Guárdalo: es siempre el mismo.</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="cform">
      <label className="f" htmlFor="q-nom">Tu nombre</label>
      <input id="q-nom" type="text" autoComplete="name" value={d.nombre} onChange={(e) => set({ nombre: e.target.value })} />
      <div className="two">
        <div><label className="f" htmlFor="q-tel">Teléfono</label>
          <input id="q-tel" type="tel" autoComplete="tel" value={d.telefono} onChange={(e) => set({ telefono: e.target.value })} /></div>
        <div><label className="f" htmlFor="q-mail">Email (opcional)</label>
          <input id="q-mail" type="email" autoComplete="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></div>
      </div>
      <label className="chk">
        <input type="checkbox" checked={d.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
        <span>Acepto las condiciones del programa y la <Link href="/privacidad">política de privacidad</Link>, y que VILAFINCAS me contacte para entregarme la recompensa.</span>
      </label>
      <div className="err" role="alert">{err}</div>
      <button type="submit" className="btn full" disabled={sending}>{sending ? "Creando tu enlace…" : "Quiero mi enlace"}</button>
    </form>
  );
}
