import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import HeroPhoto from "@/components/HeroPhoto";
import LeadForm from "@/components/LeadForm";
import Reveal from "@/components/Reveal";
import Tilt from "@/components/Tilt";
import { PHOTOS } from "@/lib/photos";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Vende tu vivienda en Viladecans y Barcelona · Vilafincas",
  description: "Valoración gratuita y plan de venta en 3 fases para propietarios en Viladecans y el área de Barcelona.",
};

const ZONAS = ["Viladecans", "Gavà", "Castelldefels", "Sant Boi", "El Prat", "Cornellà", "L'Hospitalet", "Barcelona", "Sitges", "Begues"];

const FASES = [
  { n: "I", t: "Valoración y estrategia", img: PHOTOS.barcelona, p: ["Visita y estudio de ventas reales de tu zona", "Precio de salida recomendado, con datos", "Plan y plazos por escrito"] },
  { n: "II", t: "Marketing de tu vivienda", img: PHOTOS.interior, p: ["Fotografía profesional y vídeo", "Portales inmobiliarios y anuncios en redes", "Informe de visitas y contactos cada semana"] },
  { n: "III", t: "Venta segura", img: PHOTOS.villa, p: ["Filtramos compradores y su financiación", "Negociación para conseguir el mejor precio", "Acompañamiento hasta la firma en notaría"] },
];

const FAQ = [
  ["¿La valoración tiene algún coste?", "No. Es gratuita y sin compromiso de venta."],
  ["¿Tengo que firmar exclusiva?", "Te explicaremos las ventajas de la exclusiva en la visita, pero la decisión es tuya."],
  ["¿Cuánto se tarda en vender?", "Depende de la zona y del precio. En la valoración te daremos un plazo realista basado en ventas recientes cercanas."],
  ["¿Qué hacéis con mis datos?", "Solo los usamos para contactarte sobre tu valoración. Puedes pedir que los borremos cuando quieras."],
];

export default function VenderPage() {
  return (
    <main className="lux">
      <nav className="topnav" aria-label="Principal">
        <Link href="/" className="brand"><Logo /></Link>
        <div className="navlinks">
          <Link href="/pisos">Ver pisos</Link>
          <a href="#metodo">Método</a>
          <a href="#zonas">Zonas</a>
          <a href="#faq">Preguntas</a>
          <a href="#valoracion" className="pill">Valoración gratuita</a>
        </div>
      </nav>

      {/* HERO */}
      <header className="hero" id="top">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <p className="kicker">Inmobiliaria en Viladecans · Área de Barcelona</p>
          <h1>Tu casa merece<br /><em>venderse bien.</em></h1>
          <p className="lead">Te decimos lo que vale de verdad y cómo la vamos a vender, paso a paso. Valoración gratuita en menos de 48 horas.</p>
          <div className="ctas">
            <a href="#valoracion" className="btn">Saber cuánto vale mi casa</a>
            <Link href="/valorar" className="btn ghost">Calcular el precio online</Link>
          </div>
        </div>
        <div className="hero-visual">
          <Tilt className="hero-tilt">
            <HeroPhoto />
            <span className="glare" aria-hidden="true" />
          </Tilt>
        </div>
        <a href="#valoracion" className="scrollcue" aria-label="Bajar al formulario"><span /></a>
      </header>

      {/* MARQUESINA DE ZONAS */}
      <div className="marquee" aria-label="Zonas donde trabajamos">
        <div className="track">
          {[...ZONAS, ...ZONAS].map((z, i) => <span key={i} aria-hidden={i >= ZONAS.length}>{z}<i>✦</i></span>)}
        </div>
      </div>

      {/* FORMULARIO */}
      <section className="valoracion" id="valoracion">
        <Image src={PHOTOS.salon.src} alt="" fill sizes="100vw" className="bgimg" />
        <div className="shade" />
        <div className="wrap val-grid">
          <Reveal className="val-copy">
            <h2>¿Cuánto vale tu vivienda <em>hoy</em>?</h2>
            <p>Responde cinco preguntas rápidas. Un agente de Vilafincas estudiará las ventas reales de tu calle y te llamará en menos de 24 horas.</p>
            <ul className="ticks">
              <li>Valoración profesional, gratuita y sin compromiso</li>
              <li>Plan de marketing propio para tu vivienda</li>
              <li>Solo compradores con financiación comprobada</li>
            </ul>
          </Reveal>
          <Reveal className="ficha glass" delay={120}>
            <h3>Solicita tu valoración</h3>
            <LeadForm />
          </Reveal>
        </div>
      </section>

      {/* MÉTODO EN 3 FASES */}
      <section className="metodo" id="metodo">
        <div className="wrap">
          <Reveal>
            <p className="kicker dark">El método Vilafincas</p>
            <h2>Tres fases. <em>Cero sorpresas.</em></h2>
            <p className="sub">Así sabes en todo momento qué estamos haciendo con tu vivienda y por qué.</p>
          </Reveal>
          <div className="fases">
            {FASES.map((f, i) => (
              <Reveal key={f.n} delay={i * 120}>
                <Tilt className="fase">
                  <div className="fase-img">
                    <Image src={f.img.src} alt={f.img.alt} fill sizes="(max-width: 900px) 100vw, 33vw" />
                    <span className="num">{f.n}</span>
                  </div>
                  <div className="fase-body">
                    <h3>{f.t}</h3>
                    <ul>{f.p.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                  <span className="glare" aria-hidden="true" />
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* GALERÍA */}
      <section className="galeria">
        <div className="wrap">
          <Reveal>
            <h2>Tu vivienda, presentada <em>como merece</em>.</h2>
            <p className="sub light">Fotografía, vídeo y anuncios pensados para que los compradores adecuados quieran visitarla.</p>
          </Reveal>
        </div>
        <div className="strip" tabIndex={0} aria-label="Galería de ejemplo">
          {[PHOTOS.casa, PHOTOS.interior, PHOTOS.terraza, PHOTOS.villa, PHOTOS.salon].map((p, i) => (
            <figure key={p.src} className={`shot s${i}`}>
              <Image src={p.src} alt={p.alt} fill sizes="(max-width: 600px) 80vw, 40vw" />
            </figure>
          ))}
        </div>
        <p className="note wrap">Imágenes de ejemplo. Se sustituirán por viviendas reales vendidas por Vilafincas.</p>
      </section>

      {/* ZONAS */}
      <section className="zonas" id="zonas">
        <div className="wrap zonas-grid">
          <Reveal className="zonas-copy">
            <p className="kicker dark">Desde Viladecans</p>
            <h2>Conocemos cada barrio, <em>de Castelldefels a Barcelona</em>.</h2>
            <p>Tenemos la oficina en Viladecans y vendemos viviendas en toda el área de Barcelona.</p>
            <div className="chips">{ZONAS.map((z) => <span key={z}>{z}</span>)}</div>
          </Reveal>
          <Reveal className="zonas-photo" delay={150}>
            <Tilt className="photo-tilt">
              <Image src={PHOTOS.sagrada.src} alt={PHOTOS.sagrada.alt} fill sizes="(max-width: 900px) 100vw, 50vw" />
              <span className="glare" aria-hidden="true" />
            </Tilt>
          </Reveal>
        </div>
      </section>

      {/* OPINIONES */}
      <section className="opiniones">
        <div className="wrap">
          <Reveal>
            <h2>Lo que dicen nuestros clientes</h2>
            <div className="ph">Aquí irán opiniones reales de clientes de Vilafincas, por ejemplo reseñas de Google con su permiso. No usaremos testimonios inventados.</div>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="faq" id="faq">
        <div className="wrap narrow">
          <Reveal><h2>Preguntas frecuentes</h2></Reveal>
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </div>
      </section>

      {/* CIERRE */}
      <section className="cierre">
        <Image src={PHOTOS.playa.src} alt="" fill sizes="100vw" className="bgimg" />
        <div className="shade" />
        <Reveal className="wrap cierre-copy">
          <h2>El mejor momento para saber lo que vale tu casa <em>es ahora</em>.</h2>
          <a href="#valoracion" className="btn">Pedir mi valoración gratuita</a>
        </Reveal>
      </section>

      <footer className="foot">
        <div className="wrap foot-in">
          <span className="brand"><Logo /></span>
          <span>Viladecans (Barcelona)</span>
          <span>Aviso legal · <Link href="/privacidad">Política de privacidad</Link> · Cookies</span>
        </div>
      </footer>
    </main>
  );
}
