import Image from "next/image";
import Link from "next/link";
import HeroStack from "@/components/HeroStack";
import Icon from "@/components/Icon";
import PisoCard from "@/components/PisoCard";
import Reveal from "@/components/Reveal";
import SearchBar from "@/components/SearchBar";
import Tilt from "@/components/Tilt";
import VenderCTA from "@/components/VenderCTA";
import { PHOTOS } from "@/lib/photos";
import { lugarTxt, precioTxt } from "@/lib/pisos";
import { getPisosWeb } from "@/lib/pisos-data";
import { ZONAS } from "@/lib/site";
import { NOTICIAS, fechaNoticia } from "@/lib/noticias";

const SERVICIOS = [
  { t: "Comprar con tranquilidad", icon: "key", img: PHOTOS.interior, href: "/pisos", cta: "Ver pisos en venta",
    p: "Te enseñamos viviendas que encajan contigo de verdad y te acompañamos con la hipoteca, la negociación y la firma." },
  { t: "Vender al mejor precio", icon: "home", img: PHOTOS.barcelona, href: "/vender", cta: "Valorar mi casa",
    p: "Valoración con datos reales, fotos profesionales y compradores filtrados. Sabes en todo momento qué hacemos." },
  { t: "Seguridad hasta notaría", icon: "shield", img: PHOTOS.terraza, href: "/quienes-somos", cta: "Conócenos",
    p: "Revisamos cargas, documentación y financiación para que la operación llegue a la firma sin sustos." },
];

export default async function Home() {
  const { pisos, ejemplos } = await getPisosWeb();
  const destacados = [...pisos.filter((p) => p.destacado), ...pisos.filter((p) => !p.destacado)].slice(0, 6);
  const municipios = [...new Set(pisos.map((p) => p.municipio))].sort();
  const fotos = pisos.flatMap((p) => p.fotos.slice(0, 1).map((src) => ({ src, alt: p.titulo, slug: p.slug }))).slice(0, 6);

  return (
    <>
      {/* HERO */}
      <header className="hero home-hero" id="top">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <p className="kicker">Inmobiliaria en Viladecans · Baix Llobregat y Barcelona</p>
          <h1>Tu próxima casa está <em>más cerca</em> de lo que crees.</h1>
          <p className="lead">Pisos en venta en Viladecans, Gavà, Castelldefels y toda el área de Barcelona. Y si quieres vender, te decimos lo que vale tu casa gratis.</p>
          <SearchBar municipios={municipios} />
          <p className="hero-sell">¿Quieres vender? <Link href="/vender">Valora tu casa gratis <Icon name="arrow" size={16} /></Link></p>
        </div>
        <div className="hero-visual">
          <HeroStack cards={destacados.map((p) => ({ slug: p.slug, foto: p.fotos[0] ?? PHOTOS.hero.src, titulo: p.titulo, precio: precioTxt(p), lugar: lugarTxt(p), ejemplo: p.ejemplo }))} />
        </div>
        <a href="#destacados" className="scrollcue" aria-label="Bajar a los pisos destacados"><span /></a>
      </header>

      {/* MARQUESINA */}
      <div className="marquee" aria-label="Zonas donde trabajamos">
        <div className="track">
          {[...ZONAS, ...ZONAS].map((z, i) => <span key={i} aria-hidden={i >= ZONAS.length}>{z}<i>✦</i></span>)}
        </div>
      </div>

      {/* DESTACADOS */}
      <section className="sec light" id="destacados">
        <div className="wrap">
          <Reveal className="sec-head">
            <div>
              <p className="kicker dark">Pisos en venta</p>
              <h2>Viviendas <em>destacadas</em></h2>
            </div>
            <Link href="/pisos" className="btn ghost dark">Ver todos los pisos <Icon name="arrow" size={18} /></Link>
          </Reveal>
          {ejemplos && <p className="ej-note">Estos pisos son <b>ejemplos</b> para mostrar cómo quedará la web. Se sustituirán por las viviendas reales de Vilafincas.</p>}
          <div className="pgrid">
            {destacados.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 110}><PisoCard p={p} /></Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* VENDER: apartado destacado hacia /vender */}
      <VenderCTA />

      {/* SERVICIOS */}
      <section className="sec light metodo">
        <div className="wrap">
          <Reveal>
            <p className="kicker dark">Por qué Vilafincas</p>
            <h2>Una inmobiliaria de barrio, <em>con método.</em></h2>
            <p className="sub">Compres o vendas, sabrás qué estamos haciendo y por qué.</p>
          </Reveal>
          <div className="fases">
            {SERVICIOS.map((s, i) => (
              <Reveal key={s.t} delay={i * 120}>
                <Tilt className="fase">
                  <div className="fase-img">
                    <Image src={s.img.src} alt={s.img.alt} fill sizes="(max-width: 900px) 100vw, 33vw" />
                    <span className="num ic"><Icon name={s.icon} size={30} /></span>
                  </div>
                  <div className="fase-body">
                    <h3>{s.t}</h3>
                    <p className="muted">{s.p}</p>
                    <Link href={s.href} className="more">{s.cta} <Icon name="arrow" size={16} /></Link>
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
            <h2>Entra y <em>siéntete en casa.</em></h2>
            <p className="sub light">Desliza para ver algunas de las viviendas que tenemos ahora mismo.</p>
          </Reveal>
        </div>
        <div className="strip" tabIndex={0} aria-label="Galería de viviendas">
          {fotos.map((f, i) => (
            <Link key={f.src} href={`/pisos/${f.slug}`} className={`shot s${i}`}>
              <Image src={f.src} alt={f.alt} fill sizes="(max-width: 600px) 80vw, 40vw" />
              <span className="shot-cap">{f.alt}</span>
            </Link>
          ))}
        </div>
        {ejemplos && <p className="note wrap">Imágenes de ejemplo.</p>}
      </section>

      {/* ZONAS */}
      <section className="zonas">
        <div className="wrap zonas-grid">
          <Reveal className="zonas-copy">
            <p className="kicker dark">Desde Viladecans</p>
            <h2>Conocemos cada barrio, <em>de Castelldefels a Barcelona</em>.</h2>
            <p>Tenemos la oficina en Viladecans y trabajamos en todo el Baix Llobregat y el área de Barcelona. Elige una zona para ver lo que tenemos.</p>
            <div className="chips">
              {municipios.map((z) => <Link key={z} href={`/pisos?municipio=${encodeURIComponent(z)}`}>{z}</Link>)}
            </div>
          </Reveal>
          <Reveal className="zonas-photo" delay={150}>
            <Tilt className="photo-tilt">
              <Image src={PHOTOS.sagrada.src} alt={PHOTOS.sagrada.alt} fill sizes="(max-width: 900px) 100vw, 50vw" />
              <span className="glare" aria-hidden="true" />
            </Tilt>
          </Reveal>
        </div>
      </section>

      {/* NOTICIAS */}
      <section className="sec light news-home">
        <div className="wrap">
          <Reveal className="sec-head">
            <div>
              <p className="kicker dark">Novedades</p>
              <h2>Lo último del <em>mercado</em></h2>
            </div>
            <Link href="/noticias" className="btn ghost">Ver las 10 noticias del mes</Link>
          </Reveal>
          <div className="news-mini">
            {NOTICIAS.slice(0, 3).map((n, i) => (
              <Reveal key={n.id} delay={i * 120}>
                <Link href={`/noticias#${n.id}`} className="news-card mini">
                  <div className="news-meta"><span className="news-cat">{n.categoria}</span><time dateTime={n.fecha}>{fechaNoticia(n.fecha)}</time></div>
                  <h3 className="news-t">{n.titulo}</h3>
                  <p className="muted">{n.resumen}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CIERRE */}
      <section className="cierre">
        <Image src={PHOTOS.playa.src} alt="" fill sizes="100vw" className="bgimg" />
        <div className="shade" />
        <Reveal className="wrap cierre-copy">
          <h2>¿No encuentras lo que buscas? <em>Te avisamos.</em></h2>
          <p className="lead-c">Cuéntanos qué vivienda quieres y te escribimos en cuanto entre una que encaje.</p>
          <div className="ctas center">
            <Link href="/contacto" className="btn">Contarnos qué busco</Link>
            <Link href="/vender" className="btn ghost">Quiero vender</Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
