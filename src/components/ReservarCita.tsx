"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import ContactForm from "./ContactForm";
import s from "./ReservarCita.module.css";

type Contacto = { nombre: string; telefono: string; email: string };
const TZ = "Europe/Madrid";
const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ });
const sem = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: TZ });
const num = new Intl.DateTimeFormat("es-ES", { day: "numeric", timeZone: TZ });
const mes = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: TZ });
const hora = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const largo = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: TZ });

/** Elige día y hora libres y la cita entra sola en la agenda. Si las reservas están apagadas, deja el formulario de siempre. */
export default function ReservarCita({ tipo, piso, pisoTitulo, direccion, contacto, oscuro }: {
  tipo: "visita" | "valoracion"; piso?: string; pisoTitulo?: string; direccion?: string; contacto?: Contacto; oscuro?: boolean;
}) {
  const [huecos, setHuecos] = useState<string[] | null>(null);
  const [d, setD] = useState("");
  const [h, setH] = useState("");
  const [c, setC] = useState<Contacto>(contacto ?? { nombre: "", telefono: "", email: "" });
  const [ok, setOk] = useState(!!contacto);
  const [web, setWeb] = useState("");
  const [err, setErr] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [hecha, setHecha] = useState<{ token: string | null; inicio: string } | null>(null);

  const cargar = useCallback(async () => {
    try {
      const r = await fetch("/api/reservas", { cache: "no-store" });
      const j = await r.json();
      const hs: string[] = j.activo ? j.huecos : [];
      setHuecos(hs);
      setD((x) => (x && hs.some((i) => dia.format(new Date(i)) === x) ? x : hs[0] ? dia.format(new Date(hs[0])) : ""));
    } catch { setHuecos([]); }
  }, []);
  useEffect(() => {
    let vivo = true;
    queueMicrotask(() => { if (vivo) void cargar(); });
    return () => { vivo = false; };
  }, [cargar]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (!h) return setErr("Elige una hora.");
    if (!ok) return setErr("Necesitamos tu consentimiento para reservar.");
    setErr("");
    setEnviando(true);
    try {
      const r = await fetch("/api/reservas", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...c, telefono: c.telefono.replace(/\s/g, ""), tipo, piso, direccion, inicio: h, consentimiento: ok, web }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (j.ocupado) { setH(""); void cargar(); }
        throw new Error(j.error || "No hemos podido reservar.");
      }
      setHecha({ token: j.token, inicio: h });
    } catch (x) {
      setErr(x instanceof Error ? x.message : "No hemos podido reservar.");
    } finally {
      setEnviando(false);
    }
  }

  if (hecha) return (
    <div className={`${s.hecha}${oscuro ? ` ${s.oscuro}` : ""}`} role="status">
      <p>Cita reservada</p>
      <b>{largo.format(new Date(hecha.inicio))}</b>
      <span>Si surge algún imprevisto, te llamamos.</span>
      {hecha.token && <Link href={`/cita/${hecha.token}`}>Ver, guardar o anular la cita</Link>}
    </div>
  );
  if (!huecos) return <p className={s.espera}>Buscando horas libres…</p>;
  if (!huecos.length) return tipo === "visita" && piso ? <ContactForm piso={piso} pisoTitulo={pisoTitulo} /> : <p className={s.espera}>Te llamaremos en menos de 24 horas para acordar el día.</p>;

  const dias = [...new Map(huecos.map((x) => [dia.format(new Date(x)), x])).entries()];
  return (
    <form className={`${s.caja}${oscuro ? ` ${s.oscuro}` : ""}`} onSubmit={enviar} noValidate>
      <div className={s.dias} role="group" aria-label="Día">
        {dias.map(([k, x]) => { const f = new Date(x); return (
          <button type="button" key={k} aria-pressed={d === k} onClick={() => { setD(k); setH(""); }}>
            <span>{sem.format(f)}</span><b>{num.format(f)}</b><span>{mes.format(f)}</span>
          </button>); })}
      </div>
      <div className={s.horas} role="group" aria-label="Hora">
        {huecos.filter((x) => dia.format(new Date(x)) === d).map((x) => <button type="button" key={x} aria-pressed={h === x} onClick={() => { setH(x); setErr(""); }}>{hora.format(new Date(x))}</button>)}
      </div>
      {!contacto && h && (
        <div className={s.datos}>
          <label>Nombre<input autoComplete="name" value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} /></label>
          <label>Teléfono<input type="tel" autoComplete="tel" value={c.telefono} onChange={(e) => setC({ ...c, telefono: e.target.value })} /></label>
          <label>Email<input type="email" autoComplete="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></label>
          <label className={s.trampa} aria-hidden="true">Web<input tabIndex={-1} autoComplete="off" value={web} onChange={(e) => setWeb(e.target.value)} /></label>
          <label className="chk"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            <span>Acepto la <a href="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a> y que Vilafincas me contacte sobre esta cita.</span></label>
        </div>
      )}
      <p className={s.err} role="alert">{err}</p>
      <button className="btn full" disabled={!h || enviando}>{enviando ? "Reservando…" : h ? `Reservar ${sem.format(new Date(h))} ${num.format(new Date(h))} a las ${hora.format(new Date(h))}` : "Elige una hora"}</button>
    </form>
  );
}
