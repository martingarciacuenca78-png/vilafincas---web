"use client";

import { useState, type FormEvent } from "react";
import { MOTIVOS, validateMensaje, type Mensaje, type Motivo } from "@/lib/mensaje";

/** Formulario de contacto para compradores (ficha de piso o página de contacto). */
export default function ContactForm({ piso, pisoTitulo }: { piso?: string; pisoTitulo?: string }) {
  const motivos: Motivo[] = piso ? ["visita", "info"] : ["general"];
  const [m, setM] = useState<Mensaje>({
    nombre: "", telefono: "", email: "", motivo: motivos[0], piso: piso ?? null, consentimiento: false,
    mensaje: pisoTitulo ? `Hola, me interesa «${pisoTitulo}». ¿Podéis darme más información?` : "",
  });
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const set = (p: Partial<Mensaje>) => setM((x) => ({ ...x, ...p }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = { ...m, nombre: m.nombre.trim(), email: m.email.trim(), telefono: m.telefono.replace(/\s/g, ""), mensaje: m.mensaje.trim() };
    const v = validateMensaje(clean);
    if (v) return setErr(v);
    setErr("");
    setSending(true);
    try {
      const res = await fetch("/api/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(clean) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No hemos podido enviar tu mensaje.");
      setDone(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "No hemos podido enviar tu mensaje.");
    } finally {
      setSending(false);
    }
  }

  if (done)
    return (
      <div className="ok" role="status">
        <div className="big">¡Gracias, {m.nombre.trim()}!</div>
        <p>Hemos recibido tu mensaje. Te contestamos lo antes posible, normalmente el mismo día.</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="cform">
      {motivos.length > 1 && (
        <div className="opts" aria-label="Motivo">
          {motivos.map((k) => (
            <button key={k} type="button" className="opt" aria-pressed={m.motivo === k} onClick={() => set({ motivo: k })}>
              {MOTIVOS[k]}
            </button>
          ))}
        </div>
      )}
      <label className="f" htmlFor="c-nom">Nombre</label>
      <input id="c-nom" type="text" autoComplete="name" value={m.nombre} onChange={(e) => set({ nombre: e.target.value })} />
      <div className="two">
        <div>
          <label className="f" htmlFor="c-tel">Teléfono</label>
          <input id="c-tel" type="tel" autoComplete="tel" value={m.telefono} onChange={(e) => set({ telefono: e.target.value })} />
        </div>
        <div>
          <label className="f" htmlFor="c-mail">Email</label>
          <input id="c-mail" type="email" autoComplete="email" value={m.email} onChange={(e) => set({ email: e.target.value })} />
        </div>
      </div>
      <label className="f" htmlFor="c-msg">Mensaje</label>
      <textarea id="c-msg" rows={4} value={m.mensaje} onChange={(e) => set({ mensaje: e.target.value })} placeholder="Cuéntanos qué buscas: zona, habitaciones, presupuesto…" />
      <label className="chk">
        <input type="checkbox" checked={m.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
        <span>Acepto la política de privacidad y que VILAFINCAS me contacte por teléfono, WhatsApp o email sobre mi consulta.</span>
      </label>
      <div className="err" role="alert">{err}</div>
      <button type="submit" className="btn full" disabled={sending}>{sending ? "Enviando…" : m.motivo === "visita" ? "Pedir una visita" : "Enviar mensaje"}</button>
    </form>
  );
}
