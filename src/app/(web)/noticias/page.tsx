import type { Metadata } from "next";
import NoticiaCard from "@/components/NoticiaCard";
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
          <p className="lead">Cada mes elegimos las 10 noticias sobre vivienda en Catalunya que más te pueden interesar si compras o vendes. Pulsa en una para leerla entera.</p>
          <p className="news-upd">Actualizado el {fechaNoticia(ACTUALIZADO)}</p>
        </div>
      </header>

      <section className="sec light">
        <div className="wrap ngrid destacada">
          {NOTICIAS.map((n, i) => (
            <Reveal key={n.id} delay={(i % 3) * 100}>
              <NoticiaCard n={n} priority={i < 3} />
            </Reveal>
          ))}
        </div>
      </section>

      <VenderCTA />
    </>
  );
}
