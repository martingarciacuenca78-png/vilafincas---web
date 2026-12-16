import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import VenderCTA from "@/components/VenderCTA";
import { EDICION, ACTUALIZADO, NOTICIAS, fechaNoticia } from "@/lib/noticias";

export const metadata: Metadata = {
  title: "Noticias del mercado inmobiliario en Catalunya · Vilafincas",
  description: "Las 10 noticias del mes sobre precios, hipotecas, alquiler y normativa de la vivienda en Catalunya, Barcelona y el Baix Llobregat, explicadas de forma sencilla.",
};

export default function Noticias() {
  return (
    <>
      <header className="phead">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap">
          <p className="kicker">Novedades · {EDICION}</p>
          <h1>Noticias del <em>mercado inmobiliario</em></h1>
          <p className="lead">Cada mes elegimos las 10 noticias sobre vivienda en Catalunya que más te pueden interesar si compras o vendes, y te contamos qué significan.</p>
          <p className="news-upd">Actualizado el {fechaNoticia(ACTUALIZADO)}</p>
        </div>
      </header>

      <section className="sec light">
        <div className="wrap news-list">
          {NOTICIAS.map((n, i) => (
            <Reveal key={n.id} delay={(i % 2) * 100}>
              <article className="news-card" id={n.id}>
                <div className="news-meta">
                  <span className="news-cat">{n.categoria}</span>
                  <time dateTime={n.fecha}>{fechaNoticia(n.fecha)}</time>
                </div>
                <h2 className="news-t">{n.titulo}</h2>
                <p>{n.resumen}</p>
                <ul className="news-claves">{n.claves.map((c) => <li key={c}>{c}</li>)}</ul>
                <p className="news-ti"><b>Qué significa para ti:</b> {n.paraTi}</p>
                <a className="news-src" href={n.url} target="_blank" rel="noopener noreferrer">Fuente: {n.fuente} ↗</a>
              </article>
            </Reveal>
          ))}
          <p className="news-nota">Resúmenes elaborados por Vilafincas a partir de las fuentes enlazadas. Son informativos: para tu caso concreto, <Link href="/contacto">pregúntanos</Link>.</p>
        </div>
      </section>

      <VenderCTA />
    </>
  );
}
