import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Reveal from "@/components/Reveal";
import Tilt from "@/components/Tilt";
import { PHOTOS } from "@/lib/photos";
import VenderCTA from "@/components/VenderCTA";
import { ZONAS_SEO, zonaSeo } from "@/lib/zonas-seo";

export function generateStaticParams() {
  return ZONAS_SEO.map((z) => ({ zona: z.slug }));
}

export async function generateMetadata({ params }: PageProps<"/vender-piso/[zona]">): Promise<Metadata> {
  const z = zonaSeo((await params).zona);
  if (!z) return { title: "Zona no encontrada · VILAFINCAS" };
  const title = `Vender piso en ${z.nombre} · Valoración gratis · VILAFINCAS`;
  const description = `¿Quieres vender tu piso o casa en ${z.nombre}? Te decimos lo que vale con ventas reales de tu zona. Valoración gratuita y sin compromiso.`;
  return { title, description, alternates: { canonical: `/vender-piso/${z.slug}` }, openGraph: { title, description } };
}

const PASOS = [
  ["Valoración con datos reales", "Estudiamos lo que se ha vendido de verdad cerca de tu casa, no solo lo que piden los anuncios."],
  ["Plan de venta por escrito", "Precio de salida, fotos y vídeo profesionales, portales y redes, y un informe de visitas cada semana."],
  ["Venta segura hasta notaría", "Filtramos compradores con financiación comprobada y te acompañamos hasta la firma."],
];

export default async function VenderEnZona({ params }: PageProps<"/vender-piso/[zona]">) {
  const z = zonaSeo((await params).zona);
  if (!z) notFound();
  const faq: [string, string][] = [
    [`¿Cuánto vale mi piso en ${z.nombre}?`, `Depende de la calle, la planta, el estado y los extras. Te damos una valoración gratuita basada en ventas recientes en ${z.nombre}.`],
    ["¿La valoración tiene algún coste?", "No. Es gratuita y sin compromiso de venta."],
    ["¿Cuánto se tarda en vender?", "Depende del precio de salida y de la zona. En la valoración te damos un plazo realista."],
    ["¿Qué papeles necesito para vender?", "Nota simple del Registro, certificado energético y los últimos recibos de IBI y comunidad. Te ayudamos a conseguirlos."],
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="hero about-hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <p className="kicker">Vender en {z.nombre}</p>
          <h1>Vende tu piso en <em>{z.nombre}</em> con un plan claro.</h1>
          <p className="lead">{z.nota} Te decimos lo que vale tu vivienda y cómo la vamos a vender, paso a paso.</p>
          <div className="ctas">
            <Link href="/vender#valoracion" className="btn">Saber cuánto vale mi casa</Link>
            <Link href="/vender" className="btn ghost">Cómo vendemos</Link>
          </div>
        </div>
        <div className="hero-visual">
          <Tilt className="hero-tilt">
            <div className="herophoto"><div className="herophoto-in still"><Image src={PHOTOS.hero.src} alt={PHOTOS.hero.alt} fill priority sizes="(max-width: 900px) 90vw, 40vw" /></div></div>
            <span className="glare" aria-hidden="true" />
          </Tilt>
        </div>
      </header>

      <section className="sec light">
        <div className="wrap">
          <Reveal>
            <p className="kicker dark">Cómo vendemos en {z.nombre}</p>
            <h2>Tres fases, <em>sin sorpresas</em></h2>
          </Reveal>
          <div className="valores">
            {PASOS.map(([t, p], i) => (
              <Reveal key={t} delay={i * 120}>
                <div className="valor">
                  <h3>{i + 1}. {t}</h3>
                  <p className="muted">{p}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="faq" id="faq">
        <div className="wrap narrow">
          <h2>Preguntas frecuentes sobre vender en {z.nombre}</h2>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
          <p className="muted" style={{ marginTop: 24 }}>
            También vendemos en{" "}
            {ZONAS_SEO.filter((o) => o.slug !== z.slug).map((o, i, arr) => (
              <span key={o.slug}><Link href={`/vender-piso/${o.slug}`}>{o.nombre}</Link>{i < arr.length - 1 ? ", " : "."}</span>
            ))}
          </p>
        </div>
      </section>

      <VenderCTA />
    </>
  );
}
