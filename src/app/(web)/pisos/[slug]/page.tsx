import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SaveHome } from "@/components/Favorites";
import ContactForm from "@/components/ContactForm";
import ReservarCita from "@/components/ReservarCita";
import ContarVista from "@/components/ContarVista";
import Icon from "@/components/Icon";
import PisoCard from "@/components/PisoCard";
import PisoGallery from "@/components/PisoGallery";
import TourViewer from "@/components/TourViewer";
import Reveal from "@/components/Reveal";
import VenderCTA from "@/components/VenderCTA";
import { EXTRAS, lugarTxt, precioTxt } from "@/lib/pisos";
import { getPisoWeb, getPisosWeb } from "@/lib/pisos-data";
import { SITE } from "@/lib/site";
import { tourEmbed } from "@/lib/tour";

export async function generateStaticParams() {
  const { pisos } = await getPisosWeb();
  if (!pisos.length) return [{ slug: "__sin_catalogo__" }];
  return pisos.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/pisos/[slug]">): Promise<Metadata> {
  const p = await getPisoWeb((await params).slug);
  if (!p) return { title: "Vivienda no encontrada · Vilafincas" };
  const desc = `${p.tipo} en ${lugarTxt(p)} · ${precioTxt(p)}${p.m2 ? ` · ${p.m2} m²` : ""}${p.habitaciones ? ` · ${p.habitaciones} hab.` : ""}`;
  return { title: `${p.titulo} · ${p.municipio} · Vilafincas`, description: desc, openGraph: { title: p.titulo, description: desc, images: p.fotos.slice(0, 1) } };
}

async function Ficha({ params }: { params: PageProps<"/pisos/[slug]">["params"] }) {
  const { slug } = await params;
  if (slug === "__sin_catalogo__") notFound();
  const p = await getPisoWeb(slug);
  if (!p) notFound();
  const { pisos } = await getPisosWeb();
  const otros = pisos.filter((x) => x.slug !== p.slug).sort((a, b) => Number(b.municipio === p.municipio) - Number(a.municipio === p.municipio)).slice(0, 3);
  const extras = EXTRAS.filter(([k]) => p[k]);
  const datos = [
    p.m2 && { icon: "area", k: "Superficie", v: `${p.m2} m²` },
    p.habitaciones && { icon: "bed", k: "Habitaciones", v: p.habitaciones },
    p.banos && { icon: "bath", k: "Baños", v: p.banos },
    p.planta && { icon: "floor", k: "Planta", v: p.planta },
    p.cert_energetico && { icon: "energy", k: "Cert. energético", v: p.cert_energetico },
  ].filter(Boolean) as { icon: string; k: string; v: string | number }[];
  const tour = tourEmbed(p.tour_url);
  const mapQ = encodeURIComponent(`${p.barrio ? p.barrio + ", " : ""}${p.municipio}, Barcelona`);
  const wa = SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(`Hola, me interesa el piso «${p.titulo}» (${p.municipio}).`)}` : null;

  return (
    <>
      {!p.ejemplo && <ContarVista id={p.id} />}
      <header className="phead ficha-head">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap">
          <nav className="crumbs" aria-label="Migas"><Link href="/pisos">Pisos en venta</Link> / <span>{p.municipio}</span></nav>
          <div className="fh-row">
            <div>
              <p className="kicker">{p.tipo} en venta{p.ref ? ` · Ref. ${p.ref}` : ""}</p>
              <h1>{p.titulo}</h1>
              <p className="lead"><Icon name="pin" size={18} /> {lugarTxt(p)}</p>
              {tour && <a href="#tour" className="tour-chip"><Icon name="cube" size={18} /> Tour 3D disponible</a>}
            </div>
            <div className="fh-price">
              {p.ejemplo && <span className="badge ej">Ejemplo</span>}
              {p.estado === "reservado" && <span className="badge res">Reservado</span>}
              <strong>{precioTxt(p)}</strong>
              <SaveHome id={p.id} title={p.titulo} />
              {p.precio && p.m2 ? <span>{Math.round(p.precio / p.m2).toLocaleString("es-ES")} €/m²</span> : null}
            </div>
          </div>
        </div>
      </header>

      <section className="sec light ficha-sec">
        <div className="wrap ficha-grid">
          <div className="ficha-main">
            <PisoGallery fotos={p.fotos} titulo={p.titulo} />
            {p.ejemplo && <p className="ej-note">Vivienda de ejemplo. Puedes pedirnos que busquemos una similar.</p>}
            {tour && (
              <div id="tour" className="tour-anchor"><Reveal className="tour-sec">
                <h2>Tour virtual 3D</h2>
                <p className="muted">Muévete por la vivienda desde el móvil o el ordenador. Pulsa el icono de pantalla completa para verla en grande.</p>
                <TourViewer tour={tour} poster={p.fotos[1] ?? p.fotos[0]} titulo={p.titulo} ejemplo={p.ejemplo} />
              </Reveal></div>
            )}
            <ul className="datos">
              {datos.map((d) => <li key={d.k}><Icon name={d.icon} size={22} /><span>{d.k}</span><b>{d.v}</b></li>)}
            </ul>
            {p.descripcion && (
              <Reveal className="desc">
                <h2>Sobre esta vivienda</h2>
                {p.descripcion.split(/\n\s*\n/).map((par, i) => <p key={i}>{par}</p>)}
              </Reveal>
            )}
            {extras.length > 0 && (
              <Reveal className="extras">
                <h2>Características</h2>
                <ul>{extras.map(([k, l]) => <li key={k}><Icon name="check" size={18} /> {l}</li>)}</ul>
              </Reveal>
            )}
            <Reveal className="mapa">
              <h2>Ubicación</h2>
              <p className="muted">Zona aproximada. Te damos la dirección exacta al concertar la visita.</p>
              <iframe title={`Mapa de ${lugarTxt(p)}`} src={`https://maps.google.com/maps?q=${mapQ}&z=14&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </Reveal>
          </div>
          <aside className="ficha-side">
            <div className="contact-card glass dark">
              <h3>{p.ejemplo ? "¿Buscas algo similar?" : "¿Te interesa?"}</h3>
              <p className="muted-l">{p.ejemplo ? "Cuéntanos qué buscas y te avisamos si entra una vivienda que encaje." : p.estado === "reservado" ? "Está reservada, pero podemos avisarte si vuelve a estar libre." : "Elige día y hora para verla. Queda reservado al momento."}</p>
              {p.ejemplo ? (
                <ContactForm inicial={`Busco una vivienda similar en ${p.municipio} con un presupuesto de ${precioTxt(p)}.`} />
              ) : p.estado === "reservado" ? <ContactForm piso={p.slug} pisoTitulo={p.titulo} /> : <ReservarCita tipo="visita" piso={p.slug} pisoTitulo={p.titulo} oscuro />}
              {(SITE.telefono || wa) && (
                <div className="quick">
                  {SITE.telefono && <a className="btn ghost" href={`tel:${SITE.telefono.replace(/\s/g, "")}`}><Icon name="phone" size={18} /> Llamar</a>}
                  {wa && <a className="btn ghost" href={wa} target="_blank" rel="noreferrer"><Icon name="chat" size={18} /> WhatsApp</a>}
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>

      {otros.length > 0 && (
        <section className="sec light otros">
          <div className="wrap">
            <Reveal className="sec-head"><h2>Otras viviendas <em>que te pueden gustar</em></h2><Link href="/pisos" className="btn ghost dark">Ver todas</Link></Reveal>
            <div className="pgrid">{otros.map((o, i) => <Reveal key={o.id} delay={i * 110}><PisoCard p={o} /></Reveal>)}</div>
          </div>
        </section>
      )}
      <VenderCTA />
    </>
  );
}

export default function PisoPage({ params }: PageProps<"/pisos/[slug]">) {
  return (
    <Suspense fallback={<header className="phead"><div className="wrap"><p className="kicker">Cargando vivienda…</p></div></header>}>
      <Ficha params={params} />
    </Suspense>
  );
}
