import type { Metadata } from "next";
import Image from "next/image";
import Reveal from "@/components/Reveal";
import Valorador from "@/components/Valorador";

export const metadata: Metadata = {
  title: "¿Cuánto vale mi piso? Valoración online gratis · Vilafincas",
  description: "Calcula gratis y en 1 minuto cuánto vale tu vivienda en Viladecans, Gavà, Castelldefels, Sant Boi, El Prat y el área de Barcelona.",
  alternates: { canonical: "/valorar" },
};

const PASOS = [
  ["1 minuto", "Siete pasos sobre tu vivienda y tus datos de contacto."],
  ["Precio al momento", "Si contamos con precios de tu municipio, verás un intervalo orientativo al terminar."],
  ["Afinamos con visita", "Un agente te llamará en menos de 24 horas para afinar la estimación contigo."],
];

export default function ValorarPage() {
  return (
    <section className="valoracion valorar-hero">
      <Image src="/barrio/paseo.webp" alt="" fill sizes="100vw" className="bgimg" preload />
      <div className="shade" />
      <div className="wrap val-grid">
        <Reveal className="val-copy">
          <p className="kicker">Valorador online gratuito</p>
          <h1>¿Cuánto vale <em>tu vivienda?</em></h1>
          <p>Descubre en un minuto el precio orientativo de tu vivienda en Viladecans y el área de Barcelona. Sin compromiso y sin coste.</p>
          <ul className="ticks">
            {PASOS.map(([t, p]) => <li key={t}><b>{t}.</b> {p}</li>)}
          </ul>
        </Reveal>
        <Reveal className="ficha glass" delay={120}>
          <h3>Calcula su valor</h3>
          <Valorador />
        </Reveal>
      </div>
    </section>
  );
}
