"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { MUNICIPIOS } from "@/lib/lead";
import { EXTRAS, TIPOS_PISO } from "@/lib/pisos";
import s from "./busco.module.css";

const ZONAS = MUNICIPIOS.filter((m) => m !== "Otro municipio");
const TIPOS = TIPOS_PISO.filter((t) => t !== "Local" && t !== "Estudio");
const PRECIOS = [100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375, 400, 450, 500, 550, 600, 700, 800, 1000, 1250, 1500, 2000, 3000].map((x) => x * 1000);
const eur = (n: number) => n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions) + " €";
const corto = (z: string) => z.replace(" de Llobregat", "");

/** La búsqueda se escribe como una frase: cada parte resaltada se cambia debajo. */
export default function Buscador() {
  const router = useRouter();
  const [q, setQ] = useState({ municipios: ["Viladecans"] as string[], tipos: [] as string[], habitaciones: 2, precio: 8, extras: [] as string[] });
  const [c, setC] = useState({ nombre: "", telefono: "", email: "", consentimiento: false, web: "" });
  const [err, setErr] = useState("");
  const [enviando, setEnviando] = useState(false);
  const alterna = (k: "municipios" | "tipos" | "extras", v: string) => setQ((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const y = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} o ${l.at(-1)}`);
  const precio = PRECIOS[q.precio];

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (!q.municipios.length) return setErr("Elige al menos una zona.");
    setErr("");
    setEnviando(true);
    try {
      const r = await fetch("/api/busco", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...q, ...c, precio_max: precio }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No hemos podido guardarlo.");
      router.push(`/para-ti/${j.token}`);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "No hemos podido guardarlo.");
      setEnviando(false);
    }
  }

  return (
    <form className={s.busco} onSubmit={enviar} noValidate>
      <h1 className={s.frase}>
        Busco {q.tipos.length ? <em>{y(q.tipos.map((t) => t.toLowerCase()))}</em> : <em>vivienda</em>} en{" "}
        <em>{q.municipios.length ? y(q.municipios.map(corto)) : "…"}</em>
        {q.habitaciones > 0 && <> con <em>{q.habitaciones}+ habitaciones</em></>} por menos de <em className={s.num}>{eur(precio)}</em>
      </h1>
      <div className={s.rejilla}>
        <div className={s.filtros}>
          <fieldset><legend>Zona</legend><div className={s.chips}>{ZONAS.map((z) => <button type="button" key={z} aria-pressed={q.municipios.includes(z)} onClick={() => alterna("municipios", z)}>{corto(z)}</button>)}</div></fieldset>
          <fieldset><legend>Hasta <b className={s.num}>{eur(precio)}</b></legend>
            <input type="range" aria-label="Precio máximo" min={0} max={PRECIOS.length - 1} value={q.precio} aria-valuetext={eur(precio)} onChange={(e) => setQ({ ...q, precio: Number(e.target.value) })}
              style={{ "--p": `${(q.precio / (PRECIOS.length - 1)) * 100}%` } as React.CSSProperties} /></fieldset>
          <fieldset><legend>Tipo</legend><div className={s.chips}>{TIPOS.map((z) => <button type="button" key={z} aria-pressed={q.tipos.includes(z)} onClick={() => alterna("tipos", z)}>{z}</button>)}</div></fieldset>
          <fieldset><legend>Habitaciones</legend><div className={s.chips}>{[0, 1, 2, 3, 4].map((n) => <button type="button" key={n} aria-pressed={q.habitaciones === n} onClick={() => setQ({ ...q, habitaciones: n })}>{n ? `${n} o más` : "Me da igual"}</button>)}</div></fieldset>
          <fieldset><legend>Me gustaría que tuviera</legend><div className={s.chips}>{EXTRAS.map(([k, l]) => <button type="button" key={k} aria-pressed={q.extras.includes(k)} onClick={() => alterna("extras", k)}>{l}</button>)}</div></fieldset>
        </div>
        <div className={s.datos}>
          <h2>Mira lo que encaja</h2>
          <p>Te abrimos tu selección ahora mismo y te avisamos cuando entre algo nuevo.</p>
          <label>Nombre<input autoComplete="name" value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} /></label>
          <label>Teléfono<input type="tel" autoComplete="tel" value={c.telefono} onChange={(e) => setC({ ...c, telefono: e.target.value })} /></label>
          <label>Email<input type="email" autoComplete="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></label>
          <label className={s.trampa} aria-hidden="true">Web<input tabIndex={-1} autoComplete="off" value={c.web} onChange={(e) => setC({ ...c, web: e.target.value })} /></label>
          <label className={s.chk}><input type="checkbox" checked={c.consentimiento} onChange={(e) => setC({ ...c, consentimiento: e.target.checked })} />
            <span>Acepto la <a href="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a> y que Vilafincas me escriba o me llame con pisos que encajen. Puedo darme de baja cuando quiera.</span></label>
          <p className={s.err} role="alert">{err}</p>
          <button className="btn full" disabled={enviando}>{enviando ? "Buscando…" : "Ver mis pisos"}</button>
        </div>
      </div>
    </form>
  );
}
