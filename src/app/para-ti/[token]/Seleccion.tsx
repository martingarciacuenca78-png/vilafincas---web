"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import ReservarCita from "@/components/ReservarCita";
import { activarAvisos, pararAvisos } from "./actions";
import s from "./seleccion.module.css";

type P = {
  id: string; slug: string; titulo: string; lugar: string; precio: number | null; m2: number | null; habitaciones: number | null; banos: number | null;
  fotos: string[]; motivos: string[]; fallos: string[]; reaccion: "gusta" | "no" | null;
};
const eur = (n: number | null) => (n ? n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions) + " €" : "Consultar precio");

/** Selección privada de un comprador: desliza para decidir y reserva visita sin llamar. */
export default function Seleccion({ token, nombre, resumen, pisos, avisos, clave }: {
  token: string; nombre: string; resumen: string; pisos: P[]; avisos: "baja" | "activos" | "pendientes" | "manual"; clave: string | null;
}) {
  const [r, setR] = useState<Record<string, "gusta" | "no" | null>>(() => Object.fromEntries(pisos.map((p) => [p.id, p.reaccion])));
  const [sale, setSale] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const [visita, setVisita] = useState<P | null>(null);
  const [estado, setEstado] = useState(avisos);
  const [err, setErr] = useState("");
  const [pend, start] = useTransition();
  const carta = useRef<HTMLElement>(null);
  const arr = useRef<{ x: number; dx: number } | null>(null);
  const cola = pisos.filter((p) => !r[p.id]);
  const gustan = pisos.filter((p) => r[p.id] === "gusta");
  const actual = cola[0];

  async function guardar(p: P, v: "gusta" | "no") {
    setErr("");
    try {
      const res = await fetch("/api/para-ti", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, piso: p.id, reaccion: v }) });
      if (!res.ok) throw new Error();
    } catch {
      setR((x) => ({ ...x, [p.id]: null }));
      setErr("No se ha guardado. Comprueba la conexión y vuelve a intentarlo.");
    }
  }
  function decidir(p: P, v: "gusta" | "no") {
    if (sale) return;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setSale({ id: p.id, dir: v === "gusta" ? 1 : -1 });
    setTimeout(() => { setR((x) => ({ ...x, [p.id]: v })); setSale(null); void guardar(p, v); }, quieto ? 0 : 320);
  }
  const mover = (dx: number) => {
    const c = carta.current;
    if (!c) return;
    c.style.transition = dx ? "none" : "";
    c.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 28}deg)` : "";
    c.style.setProperty("--si", String(Math.max(0, Math.min(1, dx / 110))));
    c.style.setProperty("--no", String(Math.max(0, Math.min(1, -dx / 110))));
  };

  return (
    <main className={s.pagina}>
      <header className={s.cab}>
        <Link href="/" className="brand" aria-label="Vilafincas"><Logo /></Link>
        <span>{resumen}</span>
      </header>

      {clave && estado !== "activos" && (
        <div className={s.avisar}><p>¿Te escribimos cuando entre un piso que encaje?</p>
          <button className="btn" disabled={pend} onClick={() => start(async () => { if (await activarAvisos(token, clave)) setEstado("activos"); else setErr("No se han podido activar los avisos."); })}>Sí, avisadme</button></div>
      )}

      {actual ? (
        <section className={s.mazo}>
          <div className={s.texto}>
            <h1>{nombre}, {cola.length === 1 ? "te queda uno" : <>tienes <em>{cola.length} pisos</em> que encajan</>}</h1>
            <p>Desliza a la derecha si te gusta y a la izquierda si no. Cuanto más nos digas, mejor afinamos.</p>
            <ul className={s.motivos}>
              {actual.motivos.map((m) => <li key={m}><Icon name="check" size={18} />{m}</li>)}
              {actual.fallos.map((m) => <li key={m} className={s.falta}>{m}</li>)}
            </ul>
          </div>
          <div className={s.pila}>
            {cola.slice(0, 3).reverse().map((p) => {
              const i = cola.indexOf(p), arriba = i === 0;
              return (
                <article key={p.id} ref={arriba ? carta : undefined} className={`${s.carta}${sale?.id === p.id ? (sale.dir > 0 ? ` ${s.si}` : ` ${s.no}`) : ""}`} style={{ "--i": i } as React.CSSProperties} aria-hidden={!arriba}
                  onPointerDown={arriba ? (e) => { if ((e.target as HTMLElement).closest("a,button")) return; arr.current = { x: e.clientX, dx: 0 }; e.currentTarget.setPointerCapture(e.pointerId); } : undefined}
                  onPointerMove={arriba ? (e) => { if (arr.current) { arr.current.dx = e.clientX - arr.current.x; mover(arr.current.dx); } } : undefined}
                  onPointerUp={arriba ? () => { const dx = arr.current?.dx ?? 0; arr.current = null; mover(0); if (Math.abs(dx) > 110) decidir(p, dx > 0 ? "gusta" : "no"); } : undefined}
                  onPointerCancel={arriba ? () => { arr.current = null; mover(0); } : undefined}>
                  {p.fotos[0] ? <Image src={p.fotos[0]} alt={arriba ? `Foto de ${p.titulo}` : ""} fill sizes="(max-width:900px) 92vw, 520px" draggable={false} preload={arriba} /> : <div className={s.sinfoto}>Sin fotos todavía</div>}
                  <span className={s.sello} data-v="si">Me gusta</span><span className={s.sello} data-v="no">No es para mí</span>
                  <div className={s.pie}>
                    <strong>{eur(p.precio)}</strong>
                    <h2>{p.titulo}</h2>
                    <p>{[p.lugar, p.habitaciones ? `${p.habitaciones} hab.` : null, p.m2 ? `${p.m2} m²` : null].filter(Boolean).join(" · ")}</p>
                    <Link href={`/pisos/${p.slug}`} target="_blank" tabIndex={arriba ? 0 : -1}>Ver fotos y detalles</Link>
                  </div>
                </article>
              );
            })}
            <div className={s.mandos}>
              <button aria-label="No es para mí" onClick={() => decidir(actual, "no")}><Icon name="close" size={26} /></button>
              <button className="btn" onClick={() => setVisita(actual)}>Reservar visita</button>
              <button className={s.corazon} aria-label="Me gusta" onClick={() => decidir(actual, "gusta")}><Icon name="heart" size={26} /></button>
            </div>
          </div>
        </section>
      ) : (
        <section className={s.vacio}>
          <h1>{pisos.length ? <>Eso es todo <em>por ahora</em></> : <>{nombre}, todavía no hay <em>ninguno que encaje</em></>}</h1>
          <p>{estado === "activos" ? "En cuanto entre un piso que encaje, te escribimos." : estado === "pendientes" ? "Te hemos enviado un email: pulsa el botón para activar los avisos." : estado === "baja" ? "Tienes los avisos parados." : "Ya sabemos lo que buscas. Te llamaremos cuando entre un piso que encaje."}</p>
          <Link className="btn" href="/busco">Cambiar lo que busco</Link>
        </section>
      )}
      <p className={s.err} role="alert">{err}</p>

      {gustan.length > 0 && (
        <section className={s.gustan}>
          <h2>Los que te gustan</h2>
          <ul>{gustan.map((p) => (
            <li key={p.id}>
              <div className={s.mini}>{p.fotos[0] && <Image src={p.fotos[0]} alt="" fill sizes="160px" />}</div>
              <div><b>{p.titulo}</b><span>{p.lugar} · {eur(p.precio)}</span></div>
              <button className="btn" onClick={() => setVisita(p)}>Reservar visita</button>
            </li>))}</ul>
        </section>
      )}

      <footer className={s.fin}>
        {(estado === "activos" || estado === "pendientes") && <button onClick={() => start(async () => { if (await pararAvisos(token)) setEstado("baja"); })} disabled={pend}>No quiero más avisos</button>}
        <span>Este enlace es solo tuyo.</span>
      </footer>

      {visita && (
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} className={s.dialogo} onClose={() => setVisita(null)} onClick={(e) => { if (e.target === e.currentTarget) setVisita(null); }}>
          <div className={s.dcab}><h2>Visitar {visita.titulo}</h2><button aria-label="Cerrar" onClick={() => setVisita(null)}><Icon name="close" size={18} /></button></div>
          <ReservarCita tipo="visita" piso={visita.slug} pisoTitulo={visita.titulo} />
        </dialog>
      )}
    </main>
  );
}
