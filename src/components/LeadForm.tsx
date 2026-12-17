"use client";

import { useState, type FormEvent } from "react";
import { ANUNCIADA, MUNICIPIOS, PLAZOS, TIPOS, validateLead, type Lead } from "@/lib/lead";

type Choice = { key: "tipo" | "plazo" | "anunciada"; q: string; options: readonly string[] };
const STEPS = ["tipo", "zona", "plazo", "anunciada", "contacto"] as const;
const CHOICES: Record<string, Choice> = {
  tipo: { key: "tipo", q: "¿Qué tipo de vivienda quieres vender?", options: TIPOS },
  plazo: { key: "plazo", q: "¿Cuándo te gustaría vender?", options: PLAZOS },
  anunciada: { key: "anunciada", q: "¿La vivienda ya está anunciada?", options: ANUNCIADA },
};

const empty: Lead = { tipo: "", municipio: "", cp: "", plazo: "", anunciada: "", nombre: "", telefono: "", email: "", consentimiento: false };

export default function LeadForm() {
  const [i, setI] = useState(0);
  const [lead, setLead] = useState<Lead>(empty);
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const step = STEPS[i];
  const set = (patch: Partial<Lead>) => setLead((l) => ({ ...l, ...patch }));

  function stepError(): string {
    if (step in CHOICES) return lead[CHOICES[step].key] ? "" : "Elige una opción.";
    if (step === "zona") {
      if (!lead.municipio) return "Elige el municipio.";
      if (!/^08\d{3}$/.test(lead.cp.trim())) return "Escribe un código postal de Barcelona (08xxx).";
    }
    return "";
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const m = stepError();
    if (m) return setErr(m);
    setErr("");
    if (i < STEPS.length - 1) return setI(i + 1);
    const clean = { ...lead, cp: lead.cp.trim(), nombre: lead.nombre.trim(), email: lead.email.trim(), telefono: lead.telefono.replace(/\s/g, "") };
    const v = validateLead(clean);
    if (v) return setErr(v);
    setSending(true);
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(clean) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No hemos podido enviar tus datos.");
      setDone(true);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "No hemos podido enviar tus datos.");
    } finally {
      setSending(false);
    }
  }

  if (done)
    return (
      <div className="ok">
        <div className="big">¡Gracias, {lead.nombre.trim()}!</div>
        <p>Te llamaremos en menos de 24 horas para concertar la visita.</p>
      </div>
    );

  const choice = CHOICES[step];
  return (
    <form onSubmit={submit} noValidate>
      <div className="stepn" aria-live="polite">Paso {i + 1} de {STEPS.length}</div>
      <div className="bar" aria-hidden="true"><i style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></div>

      {choice && (
        <>
          <div className="q">{choice.q}</div>
          <div className="opts">
            {choice.options.map((o) => (
              <button key={o} type="button" className="opt" aria-pressed={lead[choice.key] === o}
                onClick={() => { set({ [choice.key]: o }); setErr(""); setI(i + 1); }}>
                {o}
              </button>
            ))}
          </div>
        </>
      )}

      {step === "zona" && (
        <>
          <div className="q">¿Dónde está la vivienda?</div>
          <label className="f" htmlFor="muni">Municipio</label>
          <select id="muni" value={lead.municipio} onChange={(e) => set({ municipio: e.target.value })}>
            <option value="">Elige uno</option>
            {MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <label className="f" htmlFor="cp">Código postal</label>
          <input id="cp" type="text" inputMode="numeric" maxLength={5} autoComplete="postal-code" value={lead.cp} onChange={(e) => set({ cp: e.target.value })} />
        </>
      )}

      {step === "contacto" && (
        <>
          <div className="q">¿Dónde te enviamos la valoración?</div>
          <label className="f" htmlFor="nom">Nombre</label>
          <input id="nom" type="text" autoComplete="name" value={lead.nombre} onChange={(e) => set({ nombre: e.target.value })} />
          <label className="f" htmlFor="tel">Teléfono</label>
          <input id="tel" type="tel" autoComplete="tel" value={lead.telefono} onChange={(e) => set({ telefono: e.target.value })} />
          <label className="f" htmlFor="mail">Email</label>
          <input id="mail" type="email" autoComplete="email" value={lead.email} onChange={(e) => set({ email: e.target.value })} />
          <label className="chk">
            <input type="checkbox" checked={lead.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
            <span>Acepto la <a href="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a> y que Vilafincas me contacte por teléfono, WhatsApp o email sobre mi valoración.</span>
          </label>
        </>
      )}

      <div className="err" role="alert">{err}</div>
      {i > 0 && <div className="nav2">
        <button type="button" className="btn ghost" disabled={sending} onClick={() => { setErr(""); setI(i - 1); }}>Atrás</button>
        {!choice && <button type="submit" className="btn" disabled={sending}>
          {i === STEPS.length - 1 ? (sending ? "Enviando…" : "Quiero mi valoración") : "Siguiente"}
        </button>}
      </div>}
    </form>
  );
}
