"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import ReservarCita from "@/components/ReservarCita";
import { ANUNCIADA, PLAZOS, validateLead } from "@/lib/lead";
import { ESTADOS_VIV, EXTRAS, euros, valorar, type Vivienda } from "@/lib/valorador";
import type { Ciudad, Datos, Edificio } from "./ciudad";
import s from "./mapa.module.css";

type Portal = { texto: string; clave: string; muni: string; id: number };
type Ajuste = { m2: number; hab: number; banos: number; piso: number; ascensor: boolean; estado: string; extras: string[]; casa: boolean };
type Fase = "ficha" | "datos" | "hecho";

const limpio = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Palabras que la gente escribe de mil maneras: se ignoran al buscar. */
const RUIDO = new Set(["calle", "carrer", "c", "avenida", "avinguda", "av", "avda", "plaza", "placa", "pl", "pasaje", "passatge", "paseo", "passeig", "pg", "de", "del", "la", "el", "l", "d", "les", "els", "los", "las", "dels", "numero", "num", "n"]);
const claves = (t: string) => limpio(t).split(" ").filter((w) => w && !RUIDO.has(w));
const nombrePlanta = (i: number) => (i === 0 ? "Bajo" : `${i}ª`);
const plantaValorador = (i: number) => (i === 0 ? "Bajo" : i === 1 ? "1ª" : i === 2 ? "2ª" : i === 3 ? "3ª" : "4ª o más");
const OFICINA = { calle: "Carrer de la Mare de Déu de Montserrat", numero: "125", muni: "Viladecans" };

function direccion(e: Edificio) {
  if (!e.calle) return `Edificio en ${e.municipio}`;
  return `${e.calle}${e.numero ? `, ${e.numero}` : ""}`;
}

function inicial(e: Edificio): Ajuste {
  const casa = e.plantas <= 2 && e.huella < 260;
  return {
    casa, m2: casa ? Math.max(70, Math.min(260, Math.round((e.huella * e.plantas * 0.8) / 5) * 5)) : 80, hab: 3, banos: casa ? 2 : 1,
    piso: Math.min(e.plantas - 1, 2), ascensor: e.plantas >= 5, estado: "Buen estado", extras: [],
  };
}

/** Número que cambia rodando hasta el nuevo valor. */
function Cifra({ n }: { n: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const de = useRef(n);
  useEffect(() => {
    const a = de.current, t0 = performance.now();
    if (a === n || matchMedia("(prefers-reduced-motion: reduce)").matches) { de.current = n; if (ref.current) ref.current.textContent = euros(n); return; }
    let raf = 0;
    const f = (t: number) => {
      const k = Math.min(1, (t - t0) / 420), v = a + (n - a) * (1 - (1 - k) ** 3);
      de.current = v;
      if (ref.current) ref.current.textContent = euros(Math.round(v / 1000) * 1000);
      if (k < 1) raf = requestAnimationFrame(f); else de.current = n;
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return <span ref={ref}>{euros(n)}</span>;
}

/** Mapa 3D: toca tu edificio, mira cuánto puede valer tu piso y pide la valoración. */
export default function MapaCiudad({ precios }: { precios: Record<string, number> }) {
  const caja = useRef<HTMLDivElement>(null);
  const rotulos = useRef<HTMLDivElement>(null);
  const aviso = useRef<HTMLDivElement>(null);
  const ciudad = useRef<Ciudad | null>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const [avance, setAvance] = useState(0);
  const [intro, setIntro] = useState(true);
  const [dia, setDia] = useState(false);
  const [portales, setPortales] = useState<Portal[]>([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Edificio | null>(null);
  const [aj, setAj] = useState<Ajuste | null>(null);
  const [fase, setFase] = useState<Fase>("ficha");
  const [total, setTotal] = useState(0);

  const elegir = useCallback((e: Edificio | null) => {
    setIntro(false);
    setSel(e);
    setAj(e ? inicial(e) : null);
    setFase("ficha");
    const c = ciudad.current;
    if (!c) return;
    const movil = innerWidth < 820;
    c.hueco(e && !movil ? 400 : 0, e && movil ? innerHeight * 0.5 : 0);
    c.elegir(e);
  }, []);

  useEffect(() => {
    let vivo = true;
    let motor: Ciudad | null = null;
    (async () => {
      try {
        const [mod, res] = await Promise.all([import("./ciudad"), fetch("/mapa/ciudad.json")]);
        if (!res.ok) throw new Error(String(res.status));
        setAvance(0.6);
        const d = (await res.json()) as Datos;
        if (!vivo || !caja.current) return;
        setAvance(0.85);
        await new Promise((r) => setTimeout(r, 30)); // deja pintar la barra antes de levantar la ciudad
        if (!vivo || !caja.current) return;
        motor = new mod.Ciudad(caja.current, d);
        ciudad.current = motor;
        const lista: Portal[] = [];
        let ofi: number | null = null;
        for (const [calle, m, , nums] of d.calles) for (let i = 0; i < nums.length; i += 2) {
          const muni = d.municipios[m], id = nums[i + 1] as number;
          lista.push({ texto: `${calle}, ${nums[i]}`, clave: claves(`${calle} ${nums[i]}`).join(" "), muni, id });
          if (calle === OFICINA.calle && nums[i] === OFICINA.numero && muni === OFICINA.muni) ofi = id;
        }
        setPortales(lista);
        setTotal(motor.edificios.length);
        const ets = [...d.barrios].map(([n, x, y, ciudadGrande]) => {
          const el = document.createElement("span");
          el.textContent = n;
          el.className = ciudadGrande ? `${s.rotulo} ${s.grande}` : s.rotulo;
          rotulos.current?.append(el);
          return { x: x / 10, y: y / 10, h: ciudadGrande ? 90 : 42, el, lejos: ciudadGrande ? undefined : 1500 };
        });
        if (ofi !== null) {
          const o = motor.edificios[ofi], el = document.createElement("span");
          el.className = `${s.rotulo} ${s.oficina}`;
          el.textContent = "Vilafincas, nuestra oficina";
          rotulos.current?.append(el);
          ets.push({ x: o.x, y: o.y, h: o.altura + 14, el, lejos: 2600 });
        }
        motor.etiquetar(ets);
        motor.onElegir = (e) => { if (e) elegir(e); };
        motor.onPrimerGesto = () => setIntro(false);
        motor.onHover = (e, x, y) => {
          const a = aviso.current;
          if (!a) return;
          a.style.opacity = e ? "1" : "0";
          if (e) { a.textContent = direccion(e); a.style.transform = `translate(${x + 16}px,${y + 14}px)`; }
        };
        if (process.env.NODE_ENV !== "production") (window as unknown as { __ciudad?: Ciudad }).__ciudad = motor;
        motor.arrancar();
        setAvance(1);
        setEstado("listo");
      } catch (e) {
        console.error("[mapa]", e);
        if (vivo) setEstado("error");
      }
    })();
    const nodo = rotulos.current;
    return () => { vivo = false; motor?.parar(); ciudad.current = null; nodo?.replaceChildren(); setSel(null); setAj(null); setDia(false); setIntro(true); setEstado("cargando"); };
  }, [elegir]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") elegir(null); };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, [elegir]);

  const viv: Vivienda | null = sel && aj ? {
    tipo: aj.casa ? "Casa o chalet" : "Piso", m2: aj.m2, habitaciones: aj.hab, banos: aj.banos,
    planta: aj.casa ? "Casa (sin planta)" : plantaValorador(aj.piso), ascensor: !aj.casa && aj.ascensor, estado_vivienda: aj.estado, extras: aj.extras,
  } : null;
  const eurM2 = sel ? precios[sel.municipio] : undefined;
  const val = viv && eurM2 ? valorar(viv, eurM2) : null;

  // Planta iluminada en el edificio.
  const piso = sel?.vivienda && aj && !aj.casa ? aj.piso : -1;
  useEffect(() => { ciudad.current?.planta(piso); }, [piso, sel]);

  const encontrados = useMemo(() => {
    const ks = claves(q);
    if (!ks.length || limpio(q).length < 3) return [];
    const out: { p: Portal; n: number }[] = [];
    for (const p of portales) {
      const ws = p.clave.split(" ");
      // 2 = palabra exacta, 1 = empieza igual (los números tienen que ser exactos), 0 = no está.
      const pts = ks.map((k) => (ws.includes(k) ? 2 : !/^\d/.test(k) && ws.some((x) => x.startsWith(k)) ? 1 : 0));
      if (pts.includes(0)) continue;
      const n = pts.reduce<number>((x, y) => x + y, 0);
      out.push({ p, n: n * 10 - ws.length + (p.muni === "Viladecans" ? 1 : 0) });
    }
    return out.sort((a, b) => b.n - a.n).slice(0, 6).map((x) => x.p);
  }, [q, portales]);

  const ir = (p: Portal) => { setQ(""); const e = ciudad.current?.edificios[p.id]; if (e) elegir({ ...e, calle: p.texto.replace(/, [^,]*$/, ""), numero: p.texto.split(", ").pop()! }); };
  const cambia = (x: Partial<Ajuste>) => setAj((a) => (a ? { ...a, ...x } : a));

  return (
    <main className={`${s.mapa}${dia ? ` ${s.dia}` : ""}${sel ? ` ${s.conficha}` : ""}`}>
      <div ref={caja} className={s.lienzo}>
        <div ref={rotulos} className={s.rotulos} aria-hidden="true" />
      </div>
      <div ref={aviso} className={s.aviso} aria-hidden="true" />

      <header className={s.cabecera}>
        <Link href="/" className="brand" aria-label="Vilafincas, volver a la web"><Logo /></Link>
        <div className={s.buscador}>
          <Icon name="search" size={19} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tu calle y número" aria-label="Busca tu calle y número" autoComplete="off"
            onKeyDown={(e) => { if (e.key === "Enter" && encontrados[0]) { e.preventDefault(); ir(encontrados[0]); } }} />
          {limpio(q).length >= 3 && estado === "listo" && (
            <ul className={s.sugerencias}>
              {encontrados.map((p) => <li key={`${p.texto}${p.muni}`}><button type="button" onClick={() => ir(p)}><b>{p.texto}</b><span>{p.muni}</span></button></li>)}
              {!encontrados.length && <li className={s.nada}>No encontramos esa dirección. Prueba solo con el nombre de la calle o busca tu edificio en el mapa.</li>}
            </ul>
          )}
        </div>
        <div className={s.botones}>
          <button type="button" onClick={() => { setDia(!dia); ciudad.current?.dia(!dia); }}>{dia ? "Ver de noche" : "Ver de día"}</button>
          <button type="button" className={s.zoom} aria-label="Acercar" onClick={() => ciudad.current?.zoom(0.62)}>+</button>
          <button type="button" className={s.zoom} aria-label="Alejar" onClick={() => ciudad.current?.zoom(1.6)}>−</button>
        </div>
      </header>

      {estado !== "error" && (
        <section className={`${s.intro}${intro && !sel ? "" : ` ${s.fuera}`}`}>
          <h1>¿Cuánto vale <em>tu edificio?</em></h1>
          <p>{estado === "listo" ? "Toca tu casa en el mapa y mira cuánto puede valer. Sin registrarte." : "Levantando Viladecans y Gavà, edificio a edificio."}</p>
          {estado === "cargando" && <div className={s.barra}><i style={{ transform: `scaleX(${avance || 0.12})` }} /></div>}
          {estado === "listo" && total > 0 && <small>{new Intl.NumberFormat("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions).format(total)} edificios reales</small>}
        </section>
      )}
      {estado === "error" && (
        <section className={s.intro}>
          <h1>El mapa no se ha podido abrir</h1>
          <p>Tu navegador no permite el 3D o se ha cortado la conexión. Puedes hacer la valoración igualmente.</p>
          <Link className="btn" href="/valorar?o=mapa">Valorar mi vivienda</Link>
        </section>
      )}

      {sel && aj && (
        <aside className={s.ficha} aria-label={`Valoración en ${direccion(sel)}`} key={sel.id}>
          <div className={s.asa}>
            <div>
              <h2>{direccion(sel)}</h2>
              <p>{sel.municipio}{sel.plantasReales ? ` · ${sel.plantas === 1 ? "1 planta" : `${sel.plantas} plantas`}` : ""}</p>
            </div>
            <button type="button" className={s.cerrar} onClick={() => elegir(null)} aria-label="Cerrar"><Icon name="close" size={18} /></button>
          </div>

          {!sel.vivienda && fase === "ficha" && (
            <div className={s.cuerpo}>
              <p>Aquí no nos consta una vivienda: parece un local, una nave o un equipamiento. Si nos equivocamos, sigue y lo valoramos.</p>
              <button type="button" className="btn full" onClick={() => setSel({ ...sel, vivienda: true })}>Sí es una vivienda</button>
              <Link className="btn ghost full" href="/contacto">Quiero vender un local o una nave</Link>
            </div>
          )}

          {sel.vivienda && fase === "ficha" && (
            <div className={s.cuerpo}>
              <div className={s.precio} aria-live="polite">
                {val ? (<><p>{aj.casa ? "Una casa así" : "Un piso así"} puede venderse entre</p>
                  <strong><Cifra n={val.min} /> <i>y</i> <Cifra n={val.max} /></strong></>)
                  : <p>En {sel.municipio} preparamos la valoración a mano, con las ventas reales de la zona.</p>}
              </div>

              <div className={s.doble}>
                <button type="button" aria-pressed={!aj.casa} onClick={() => cambia({ casa: false, m2: 80 })}>Piso</button>
                <button type="button" aria-pressed={aj.casa} onClick={() => cambia({ casa: true, m2: Math.max(aj.m2, 120) })}>Casa</button>
              </div>

              <label className={s.regla}>
                <span>Superficie <b>{aj.m2} m²</b></span>
                <input type="range" min={30} max={aj.casa ? 400 : 200} step={5} value={aj.m2} onChange={(e) => cambia({ m2: Number(e.target.value) })}
                  style={{ "--p": `${((aj.m2 - 30) / ((aj.casa ? 400 : 200) - 30)) * 100}%` } as React.CSSProperties} />
              </label>

              {!aj.casa && (
                <div className={s.bloque}>
                  <span>Planta</span>
                  <div className={s.plantas}>
                    {Array.from({ length: Math.max(sel.plantas, 1) }, (_, i) => (
                      <button type="button" key={i} aria-pressed={aj.piso === i} onClick={() => cambia({ piso: i })}>{nombrePlanta(i)}</button>
                    ))}
                  </div>
                  <label className={s.si}><input type="checkbox" checked={aj.ascensor} onChange={(e) => cambia({ ascensor: e.target.checked })} /> Tiene ascensor</label>
                </div>
              )}

              <div className={s.pares}>
                {([["hab", "Habitaciones", 0, 10], ["banos", "Baños", 1, 6]] as const).map(([k, l, a, b]) => (
                  <div key={k}><span>{l}</span>
                    <div className={s.mas}>
                      <button type="button" aria-label={`Menos ${l.toLowerCase()}`} disabled={aj[k] <= a} onClick={() => cambia({ [k]: aj[k] - 1 })}>−</button>
                      <b>{aj[k]}</b>
                      <button type="button" aria-label={`Más ${l.toLowerCase()}`} disabled={aj[k] >= b} onClick={() => cambia({ [k]: aj[k] + 1 })}>+</button>
                    </div>
                  </div>
                ))}
              </div>

              <div className={s.bloque}><span>Estado</span>
                <div className={s.chips}>{ESTADOS_VIV.map((x) => <button type="button" key={x} aria-pressed={aj.estado === x} onClick={() => cambia({ estado: x })}>{x}</button>)}</div>
              </div>
              <div className={s.bloque}><span>Extras</span>
                <div className={s.chips}>{EXTRAS.map((x) => (
                  <button type="button" key={x} aria-pressed={aj.extras.includes(x)} onClick={() => cambia({ extras: aj.extras.includes(x) ? aj.extras.filter((y) => y !== x) : [...aj.extras, x] })}>{x}</button>
                ))}</div>
              </div>
              {val && <p className={s.nota}>Estimación automática con el precio medio de los anuncios en {sel.municipio} ({eurM2!.toLocaleString("es-ES")} €/m²). No tiene en cuenta la calle, la luz ni las vistas: eso lo afinamos con una visita.</p>}
              <div className={s.pie}><button type="button" className="btn full" onClick={() => setFase("datos")}>Que lo valore un agente</button></div>
            </div>
          )}

          {fase !== "ficha" && viv && (
            <Contacto edificio={sel} viv={viv} hecho={fase === "hecho"} onHecho={() => setFase("hecho")} onVolver={() => setFase("ficha")} />
          )}
        </aside>
      )}

      <footer className={s.fuentes}>
        Mapa: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>, <a href="https://docs.overturemaps.org/attribution" target="_blank" rel="noopener noreferrer">Overture Maps</a>, IGN y OpenAddresses
      </footer>
    </main>
  );
}

function Contacto({ edificio, viv, hecho, onHecho, onVolver }: { edificio: Edificio; viv: Vivienda; hecho: boolean; onHecho: () => void; onVolver: () => void }) {
  const [d, setD] = useState({ nombre: "", telefono: "", email: "", plazo: "", anunciada: ANUNCIADA[0] as string, consentimiento: false });
  const [err, setErr] = useState("");
  const [enviando, setEnviando] = useState(false);
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const dir = direccion(edificio);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const conPrecio = ["Viladecans", "Gavà", "Castelldefels", "Sant Boi de Llobregat"].includes(edificio.municipio);
    const body = {
      ...viv, ...d, nombre: d.nombre.trim(), email: d.email.trim(), telefono: d.telefono.replace(/\s/g, ""),
      municipio: conPrecio ? edificio.municipio : "Otro municipio", cp: edificio.cp ?? "08840", direccion: `${dir} (${edificio.municipio})`, o: "mapa",
    };
    const v = validateLead(body);
    if (v) return setErr(v);
    setErr("");
    setEnviando(true);
    try {
      const r = await fetch("/api/valorar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No hemos podido enviarlo. Inténtalo de nuevo.");
      (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq?.("track", "Lead", { content_name: "mapa" });
      onHecho();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "No hemos podido enviarlo.");
    } finally {
      setEnviando(false);
    }
  }

  if (hecho) return (
    <div className={s.cuerpo}>
      <h3>Listo, {d.nombre.trim().split(" ")[0]}. ¿Cuándo pasamos?</h3>
      <p>Elige hora y un agente va a verlo, gratis y sin compromiso. Si prefieres que te llamemos, no hace falta que hagas nada más.</p>
      <ReservarCita tipo="valoracion" direccion={`${dir} (${edificio.municipio})`} contacto={{ nombre: d.nombre.trim(), telefono: d.telefono.replace(/\s/g, ""), email: d.email.trim() }} oscuro />
    </div>
  );

  return (
    <form className={s.cuerpo} onSubmit={enviar} noValidate>
      <button type="button" className={s.volver} onClick={onVolver}>Cambiar los datos del piso</button>
      <h3>¿A quién se lo enviamos?</h3>
      <p>Un agente revisa tu dirección con ventas cercanas y te da un precio de verdad.</p>
      <label className={s.campo}>Nombre<input autoComplete="name" value={d.nombre} onChange={(e) => set({ nombre: e.target.value })} /></label>
      <label className={s.campo}>Teléfono<input type="tel" autoComplete="tel" value={d.telefono} onChange={(e) => set({ telefono: e.target.value })} /></label>
      <label className={s.campo}>Email<input type="email" autoComplete="email" value={d.email} onChange={(e) => set({ email: e.target.value })} /></label>
      <div className={s.bloque}><span>¿Cuándo quieres vender?</span>
        <div className={s.chips}>{PLAZOS.map((x) => <button type="button" key={x} aria-pressed={d.plazo === x} onClick={() => set({ plazo: x })}>{x}</button>)}</div></div>
      <div className={s.bloque}><span>¿Ya está anunciado?</span>
        <div className={s.chips}>{ANUNCIADA.map((x) => <button type="button" key={x} aria-pressed={d.anunciada === x} onClick={() => set({ anunciada: x })}>{x}</button>)}</div></div>
      <label className={s.si}><input type="checkbox" checked={d.consentimiento} onChange={(e) => set({ consentimiento: e.target.checked })} />
        <span>Acepto la <a href="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a> y que Vilafincas me contacte sobre mi valoración.</span></label>
      <p className={s.err} role="alert">{err}</p>
      <button className="btn full" disabled={enviando}>{enviando ? "Enviando…" : "Pedir la valoración"}</button>
    </form>
  );
}
