import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Staging from "@/components/Staging";
import VenderCTA from "@/components/VenderCTA";
import Reveal from "@/components/Reveal";
import Tilt from "@/components/Tilt";
import { PHOTOS } from "@/lib/photos";
import { ZONAS_SEO } from "@/lib/zonas-seo";

export const metadata: Metadata = {
  title: "Vende tu vivienda en Viladecans y Barcelona · Vilafincas",
  description: "Valoración gratuita y plan de venta en 3 fases para propietarios en Viladecans y el área de Barcelona.",
};

const FASES = [
  { n: "I", t: "Valoración y precio", img: PHOTOS.firma, p: ["Visita y estudio de ventas reales de tu zona", "Precio de salida recomendado, con datos", "Plan y plazos por escrito"] },
  { n: "II", t: "Presentación del piso", img: PHOTOS.interior, p: ["Fotografía profesional y vídeo", "Portales inmobiliarios y anuncios en redes", "Informe de visitas y contactos cada semana"] },
  { n: "III", t: "Venta segura", img: PHOTOS.entrega, p: ["Filtramos compradores y su financiación", "Negociación de las ofertas contigo", "Acompañamiento hasta la firma en notaría"] },
];

const FAQ = [
  ["¿La valoración tiene algún coste?", "No. Es gratuita y sin compromiso de venta."],
  ["¿Tengo que firmar exclusiva?", "Te explicaremos las ventajas de la exclusiva en la visita, pero la decisión es tuya."],
  ["¿Cuánto se tarda en vender?", "Depende de la zona y del precio. En la valoración te daremos un plazo realista basado en ventas recientes cercanas."],
  ["¿Qué hacéis con mis datos?", "Solo los usamos para contactarte sobre tu valoración. Puedes pedir que los borremos cuando quieras."],
];

export default function VenderPage() {
  return (
    <>
      <SiteNav />
      <main className="lux">
        <VenderCTA landing />

        {/* MÉTODO EN 3 FASES */}
        <section className="metodo" id="metodo">
          <div className="wrap">
            <Reveal>
              <p className="kicker dark">El método Vilafincas</p>
              <h2>Tu plan <em>de venta.</em></h2>
              <p className="sub">Así sabes en todo momento qué estamos haciendo con tu vivienda y por qué.</p>
            </Reveal>
            <div className="fases">
              {FASES.map((f, i) => (
                <Reveal key={f.n} delay={i * 120}>
                  <div className="fase">
                    <div className="fase-img">
                      <Image src={f.img.src} alt={f.img.alt} fill sizes="(max-width: 900px) 100vw, 33vw" />
                      <span className="num">{f.n}</span>
                    </div>
                    <div className="fase-body">
                      <h3>{f.t}</h3>
                      <ul>{f.p.map((x) => <li key={x}>{x}</li>)}</ul>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <Staging />

        {/* ZONAS */}
        <section className="zonas" id="zonas">
          <div className="wrap zonas-grid">
            <Reveal className="zonas-copy">
              <p className="kicker dark">Desde Viladecans</p>
              <h2>Vendemos pisos en <em>tu zona.</em></h2>
              <p>Tenemos la oficina en Viladecans y vendemos viviendas en toda el área de Barcelona.</p>
              <div className="chips">{ZONAS_SEO.map(z => <Link key={z.slug} href={`/vender-piso/${z.slug}`}>{z.nombre}</Link>)}</div>
            </Reveal>
            <Reveal className="zonas-photo" delay={150}>
              <Tilt className="photo-tilt">
                <Image src={PHOTOS.calle.src} alt={PHOTOS.calle.alt} fill sizes="(max-width: 900px) 100vw, 50vw" />
                <span className="glare" aria-hidden="true" />
              </Tilt>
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
        <section className="cierre vf-close">

          <Reveal className="wrap cierre-copy">
            <h2>¿Hablamos de <em>tu vivienda?</em></h2>
            <a href="#valoracion" className="btn">Pedir mi valoración gratuita</a>
          </Reveal>
        </section>

      </main>
      <SiteFooter />
    </>
  );
}
