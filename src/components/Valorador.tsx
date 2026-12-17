"use client";

import { useState, type FormEvent } from "react";
import { ANUNCIADA, MUNICIPIOS, PLAZOS, TIPOS, validateLead } from "@/lib/lead";
import { ESTADOS_VIV, EXTRAS, PLANTAS, euros, type Valoracion } from "@/lib/valorador";
import { SITE } from "@/lib/site";

const STEPS = ["tipo", "zona", "medidas", "estado", "plazo", "anunciada", "contacto"] as const;
type Datos = {
  tipo: string; municipio: string; cp: string; m2: string; habitaciones: string; banos: string;
  planta: string; ascensor: boolean; estado_vivienda: string; extras: string[];
  plazo: string; anunciada: string; nombre: string; telefono: string; email: string; consentimiento: boolean;
};
const empty: Datos = {
  tipo: "", municipio: "", cp: "", m2: "", habitaciones: "", banos: "", planta: "", ascensor: false,
  estado_vivienda: "", extras: [], plazo: "", anunciada: "", nombre: "", telefono: "", email: "", consentimiento: false,
};
const CHOICES = {
  tipo: { key: "tipo", q: "¿Qué vivienda quieres valorar?", options: TIPOS },
  estado: { key: "estado_vivienda", q: "¿En qué estado está?", options: ESTADOS_VIV },
  plazo: { key: "plazo", q: "¿Estás pensando en vender?", options: PLAZOS },
  anunciada: { key: "anunciada", q: "¿La vivienda ya está anunciada?", options: ANUNCIADA },
} as const;

const entero = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);

/** Campaña de la URL (?o=buzoneo-gava o ?utm_campaign=…) para medir QR, carteles y anuncios. */
function campana(): string | undefined {
  const q = new URLSearchParams(window.location.search);
  return q.get("o") ?? q.get("utm_campaign") ?? undefined;
}

/** Valorador online: 7 pasos rápidos y precio orientativo al momento. */
export default function Valorador({ referido }: { referido?: string } = {}) {
  const [i, setI] = useState(0);
  const [d, setD] = useState<Datos>(empty);
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [res, setRes] = useState<{ val: Valoracion | null } | null>(null);
  const step = STEPS[i];
  const set = (p: Partial<Datos>) => setD((x) => ({ ...x, ...p }));
  const esCasa = d.planta === "Casa (sin planta)";

  function stepError(): string {
    if (step === "zona") {
      if (!d.municipio) return "Elige el municipio.";
      if (!/^08\d{3}$/.test(d.cp.trim())) return "Escribe un código postal de Barcelona (08xxx).";
    }
    if (step === "medidas") {
      const m2 = entero(d.m2);
      if (!(m2 >= 20 && m2 <= 1500)) return "Escribe los metros cuadrados (entre 20 y 1.500).";
      if (!(entero(d.habitaciones) >= 0)) return "Indica las habitaciones.";
      if (!(entero(d.banos) >= 1)) return "Indica los baños.";
      if (!d.planta) return "Elige la planta.";
    }
    if (step === "estado" && !d.estado_vivienda) return "Elige el estado.";
    if (step === "tipo" && !d.tipo) return "Elige una opción.";
    if (step === "plazo" && !d.plazo) return "Elige una opción.";
    if (step === "anunciada" && !d.anunciada) return "Elige una opción.";
    return "";
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const m = stepError();
    if (m) return setErr(m);
    setErr("");
    if (i < STEPS.length - 1) return setI(i + 1);
    const body = {
      ...d, cp: d.cp.trim(), nombre: d.nombre.trim(), email: d.email.trim(), telefono: d.telefono.replace(/\s/g, ""),
      m2: entero(d.m2), habitaciones: entero(d.habitaciones), banos: entero(d.banos), ascensor: !esCasa && d.ascensor, o: campana(), ref: referido,
    };
    const v = validateLead(body);
    if (v) return setErr(v);
    setSending(true);
    try {
      const r = await fetch("/api/valorar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "No hemos podido calcular la valoración.");
      setRes({ val: data.valoracion ?? null });
      (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq?.("track", "Lead", { content_name: "valorador" });
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "No hemos podido calcular la valoración.");
    } finally {
      setSending(false);
    }
  }

  if (res) {
    const tel = SITE.telefono?.replace(/\s/g, "");
    return (
      <div className="vres">
        {res.val ? (
          <>
            <p className="vres-k">Tu vivienda en {d.municipio} podría venderse entre</p>
            <div className="vres-big"><b>{euros(res.val.min)}</b> <span>y</span> <b>{euros(res.val.max)}</b></div>
            <div className="vres-bar" aria-hidden="true"><i /></div>
            <p className="vres-mid">Precio más probable: <b>{euros(res.val.medio)}</b></p>
            <p className="vres-note">Es una estimación automática con precios medios de {d.municipio} y los datos que nos has dado. El precio real depende de la calle, la luz, las vistas y las ventas recientes de tu zona.</p>
          </>
        ) : (
          <>
            <p className="vres-k">¡Gracias, {d.nombre.trim()}!</p>
            <p className="vres-note">Para tu zona preparamos la valoración a mano con las ventas reales cercanas.</p>
          </>
        )}
        <p className="vres-next"><b>{d.nombre.trim()}, te llamaremos en menos de 24 horas</b> para afinar el precio con una visita gratuita y sin compromiso.</p>
        {tel && <a className="btn full" href={`tel:${tel}`}>Llamar ahora a Vilafincas</a>}
        {SITE.whatsapp && <a className="btn ghost full" style={{ marginTop: 10 }} href={`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent("Hola, acabo de hacer la valoración online de mi vivienda en " + d.municipio + ".")}`}>Escribir por WhatsApp</a>}
      </div>
    );
  }

  const choice = step in CHOICES ? CHOICES[step as keyof typeof CHOICES] : null;
  return (
    <form onSubmit={submit} noValidate>
      <div className="stepn" aria-live="polite">Paso {i + 1} de {STEPS.length}</div>
      <div className="bar" aria-hidden="true"><i style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></div>

      {choice && (
        <>
          <div className="q">{choice.q}</div>
          <div className="opts">
            {choice.options.map((o) => (
              <button key={o} type="button" className="opt" aria-pressed={d[choice.key] === o}
                onClick={() => { set({ [choice.key]: o }); setErr(""); if (step !== "estado") setI(i + 1); }}>
                {o}
              </button>
            ))}
          </div>
          {step === "estado" && (
            <>
              <div className="q" style={{ marginTop: 18 }}>¿Tiene alguno de estos extras?</div>
              <div className="vchips">
                {EXTRAS.map((x) => (
                  <button key={x} type="button" className="vchip" aria-pressed={d.extras.includes(x)}
                    onClick={() => set({ extras: d.extras.includes(x) ? d.extras.filter((y) => y !== x) : [...d.extras, x] })}>{x}</button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {step === "zona" && (
        <>
          <div className="q">¿Dónde está la vivienda?</div>
          <label className="f" htmlFor="v-muni">Municipio</label>
          <select id="v-muni" value={d.municipio} onChange={(e) => set({ municipio: e.target.value })}>
            <option value="">Elige uno</option>
            {MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <label className="f" htmlFor="v-cp">Código postal</label>
          <input id="v-cp" type="text" inputMode="numeric" maxLength={5} autoComplete="postal-code" value={d.cp} onChange={(e) => set({ cp: e.target.value })} />
        </>
      )}

      {step === "medidas" && (
        <>
          <div className="q">Cuéntanos cómo es</div>
          <div className="vgrid3">
            <div><label className="f" htmlFor="v-m2">Metros²</label>
              <input id="v-m2" type="text" inputMode="numeric" maxLength={4} placeholder="80" value={d.m2} onChange={(e) => set({ m2: e.target.value })} /></div>
            <div><label className="f" htmlFor="v-hab">Habitaciones</label>
              <input id="v-hab" type="text" inputMode="numeric" maxLength={2} placeholder="3" value={d.habitaciones} onChange={(e) => set({ habitaciones: e.target.value })} /></div>
            <div><label className="f" htmlFor="v-ban">Baños</label>
              <input id="v-ban" type="text" inputMode="numeric" maxLength={2} placeholder="1" value={d.banos} onChange={(e) => set({ banos: e.target.value })} /></div>
          </div>
          <label className="f" htmlFor="v-pl">Planta</label>
          <select id="v-pl" value={d.planta} onChange={(e) => set({ planta: e.target.value })}>
            <option value="">Elige una</option>
            {PLANTAS.map((p) => <option key={p}>{p}</option>)}
          </select>
          {!esCasa && d.planta && (
            <label className="chk"><input type="checkbox" checked={d.ascensor} onChange={(e) => set({ ascensor: e.target.checked })} /><span>El edificio tiene ascensor</span></label>
          )}
        </>
      )}

      {step === "contacto" && (
        <>
          <div className="q">¡Último paso! ¿A quién le mostramos el resultado?</div>
          <label className="f" htmlFor="v-nom">Nombre</label>
          <input id="v-nom" type="text" autoComplete="name" value={d.nombre} onChange={(e) => set({ nombre: e.target.value })} />
          <label className="f" htmlFor="v-tel">Teléfono</label>
          <input id="v-tel" type="tel" autoComplete="tel" value={d.telefono} onChange={(e) => set({ telefono: e.target.value })} />
          <label className="f" htmlFor="v-mail">Email</label>
          <input id="v-mail" type="email" autoComplete="email" value={d.email} onChange={(e) => set({ email: e.target.value })} />
          <label className="chk">
            <input type="checkbox" checked={d.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
            <span>Acepto la <a href="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a> y que Vilafincas me contacte por teléfono, WhatsApp o email sobre mi valoración.</span>
          </label>
        </>
      )}

      <div className="err" role="alert">{err}</div>
      {i > 0 && <div className="nav2">
        <button type="button" className="btn ghost" disabled={sending} onClick={() => { setErr(""); setI(i - 1); }}>Atrás</button>
        {(!choice || step === "estado") && <button type="submit" className="btn" disabled={sending}>
          {i === STEPS.length - 1 ? (sending ? "Calculando…" : "Ver mi valoración") : "Siguiente"}
        </button>}
      </div>}
    </form>
  );
}
