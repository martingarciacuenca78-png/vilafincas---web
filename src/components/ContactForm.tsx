"use client";

import { useState, type FormEvent } from "react";
import { MOTIVOS, validateMensaje, type Mensaje, type Motivo } from "@/lib/mensaje";

function madridDate() {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });
  return parts.format(new Date());
}

/** Formulario de contacto para compradores (ficha de piso o página de contacto). */
export default function ContactForm({ piso, pisoTitulo, cita = false, inicial = "" }: { piso?: string; pisoTitulo?: string; cita?: boolean; inicial?: string }) {
  const motivos: Motivo[] = piso ? ["visita", "info"] : ["general"];
  const [m, setM] = useState<Mensaje>({
    nombre: "", telefono: "", email: "", motivo: motivos[0], piso: piso ?? null, consentimiento: false,
    mensaje: pisoTitulo ? `Hola, me interesa «${pisoTitulo}». ¿Podéis darme más información?` : inicial,
  });
  const [day, setDay] = useState("");
  const [period, setPeriod] = useState("Sin preferencia");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const set = (p: Partial<Mensaje>) => setM((x) => ({ ...x, ...p }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const clean = { ...m, nombre: m.nombre.trim(), email: m.email.trim(), telefono: m.telefono.replace(/\s/g, ""), mensaje: m.mensaje.trim() };
    if (cita) {
      if (day && day < madridDate()) return setErr("Elige hoy o una fecha posterior.");
      if (day && [0, 6].includes(new Date(day + "T12:00:00Z").getUTCDay())) return setErr("Elige un día de lunes a viernes o deja la fecha en blanco para acordarla por teléfono.");
      const fecha = day ? day.split("-").reverse().join("/") : "A convenir";
      clean.mensaje = [`Solicitud de cita en oficina · ${fecha} · ${period}`, clean.mensaje].filter(Boolean).join("\n");
    }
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
        <p>{cita ? "Hemos recibido tu solicitud. Te llamaremos para confirmar la cita." : "Hemos recibido tu mensaje. Te contestamos lo antes posible, normalmente el mismo día."}</p>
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
      {cita && (
        <div className="two">
          <div>
            <label className="f" htmlFor="c-dia">Día (opcional)</label>
            <input id="c-dia" type="date" onFocus={e => { e.currentTarget.min = madridDate(); }} value={day} onChange={e => setDay(e.target.value)} />
          </div>
          <div>
            <label className="f" htmlFor="c-turno">Franja horaria</label>
            <select id="c-turno" value={period} onChange={e => setPeriod(e.target.value)}>
              {["Sin preferencia", "Mañana", "Tarde"].map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
      )}
      <label className="f" htmlFor="c-msg">{cita ? "¿Qué te gustaría consultar?" : "Mensaje"}</label>
      <textarea id="c-msg" rows={cita ? 2 : 4} value={m.mensaje} onChange={(e) => set({ mensaje: e.target.value })} placeholder={cita ? "Por ejemplo, quiero vender mi piso y comprar otro en el barrio." : "Zona, habitaciones, presupuesto…"} />
      <label className="chk">
        <input type="checkbox" checked={m.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
        <span>Acepto la <a href="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a> y que Vilafincas me contacte por teléfono, WhatsApp o email sobre mi consulta.</span>
      </label>
      <div className="err" role="alert">{err}</div>
      <button type="submit" className="btn full" disabled={sending}>{sending ? "Enviando…" : cita ? "Solicitar cita" : m.motivo === "visita" ? "Pedir una visita" : "Enviar mensaje"}</button>
    </form>
  );
}
