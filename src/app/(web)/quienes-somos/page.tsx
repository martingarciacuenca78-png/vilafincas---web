import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";
import Reveal from "@/components/Reveal";
import Tilt from "@/components/Tilt";
import VenderCTA from "@/components/VenderCTA";
import { PHOTOS } from "@/lib/photos";
import { SITE, ZONAS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Quiénes somos · Vilafincas, inmobiliaria en Viladecans",
  description: "Inmobiliaria con oficina en Viladecans que compra y vende viviendas en el Baix Llobregat y el área de Barcelona.",
};

const VALORES = [
  { icon: "chat", t: "Claridad", p: "Te explicamos cada paso con palabras sencillas y por escrito. Sin letra pequeña." },
  { icon: "pin", t: "Cercanía", p: "Somos de aquí. Conocemos las calles, los precios reales y lo que busca quien compra en cada barrio." },
  { icon: "shield", t: "Seguridad", p: "Revisamos documentación, cargas y financiación para que la operación llegue a notaría sin sorpresas." },
];

export default function QuienesSomos() {
  return (
    <>
      <header className="hero about-hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <p className="kicker">Quiénes somos</p>
          <h1>Una inmobiliaria <em>de Viladecans</em>, para toda Barcelona.</h1>
          <p className="lead">En Vilafincas ayudamos a familias a comprar y vender su casa con tranquilidad. Trabajamos con método, con datos reales del mercado y con trato cercano, como nos gustaría que nos trataran a nosotros.</p>
          <div className="ctas">
            <Link href="/pisos" className="btn">Ver pisos en venta</Link>
            <Link href="/contacto" className="btn ghost">Hablar con nosotros</Link>
          </div>
        </div>
        <div className="hero-visual">
          <Tilt className="hero-tilt">
            <div className="herophoto"><div className="herophoto-in still"><Image src={PHOTOS.calle.src} alt={PHOTOS.calle.alt} fill priority sizes="(max-width: 900px) 90vw, 40vw" /></div></div>
            <span className="glare" aria-hidden="true" />
          </Tilt>
        </div>
      </header>

      <section className="sec light">
        <div className="wrap">
          <Reveal>
            <p className="kicker dark">Cómo trabajamos</p>
            <h2>Lo que nos <em>importa</em></h2>
          </Reveal>
          <div className="valores">
            {VALORES.map((v, i) => (
              <Reveal key={v.t} delay={i * 120}>
                <Tilt className="valor">
                  <span className="valor-ic"><Icon name={v.icon} size={28} /></span>
                  <h3>{v.t}</h3>
                  <p className="muted">{v.p}</p>
                  <span className="glare" aria-hidden="true" />
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="zonas">
        <div className="wrap zonas-grid">
          <Reveal className="zonas-copy">
            <p className="kicker dark">Nuestra oficina</p>
            <h2>Personas que <em>conocen tu barrio</em>.</h2>
            <p>Te atendemos en {SITE.direccion}. Cuéntanos qué necesitas y revisaremos juntos las opciones de tu zona.</p>
            <Link href="/contacto" className="more">Pedir cita <Icon name="arrow" size={18} /></Link>
            <div className="chips">{ZONAS.map((z) => <span key={z}>{z}</span>)}</div>
          </Reveal>
          <Reveal className="zonas-photo" delay={150}>
            <Tilt className="photo-tilt">
              <Image src={PHOTOS.hero.src} alt={PHOTOS.hero.alt} fill sizes="(max-width: 900px) 100vw, 50vw" />
              <span className="glare" aria-hidden="true" />
            </Tilt>
          </Reveal>
        </div>
      </section>

      <VenderCTA />
    </>
  );
}
