import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import Reveal from "@/components/Reveal";
import TourViewer from "@/components/TourViewer";
import VenderCTA from "@/components/VenderCTA";
import { PHOTOS } from "@/lib/photos";
import { SITE } from "@/lib/site";
import { TOUR_EJEMPLO, tourEmbed } from "@/lib/tour";

export const metadata: Metadata = {
  title: "Visita nuestra oficina en 3D · VILAFINCAS Viladecans",
  description: "Recorre en 3D la oficina de VILAFINCAS en Viladecans antes de venir a vernos.",
};

export default function Oficina() {
  const ejemplo = !SITE.tourOficina;
  const tour = tourEmbed(SITE.tourOficina ?? TOUR_EJEMPLO)!;
  const mapQ = encodeURIComponent(SITE.direccion ?? "Viladecans, Barcelona");
  return (
    <>
      <header className="phead">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap">
          <p className="kicker">Nuestra oficina</p>
          <h1>Ven a vernos <em>sin moverte de casa</em>.</h1>
          <p className="lead">Recorre en 3D la oficina de VILAFINCAS en Viladecans. Así sabrás dónde estamos y cómo es antes de venir a tomar un café con nosotros.</p>
        </div>
      </header>

      <section className="sec light">
        <div className="wrap">
          <Reveal>
            <TourViewer tour={tour} poster={PHOTOS.interior.src} titulo="Oficina VILAFINCAS" ejemplo={ejemplo} />
          </Reveal>
          {ejemplo && (
            <p className="ej-note tour-note">Este recorrido es un <b>ejemplo</b> para mostrar cómo se verá. Muy pronto podrás recorrer nuestra oficina real.</p>
          )}
          <div className="ofi-grid">
            <Reveal className="ofi-info">
              <h2>Dónde <em>estamos</em></h2>
              <ul className="ofi-list">
                {SITE.direccion && <li><Icon name="pin" /> {SITE.direccion}</li>}
                {SITE.telefono && <li><Icon name="phone" /> <a href={`tel:${SITE.telefono.replace(/\s/g, "")}`}>{SITE.telefono}</a></li>}
                {SITE.horario && <li><Icon name="clock" /> {SITE.horario}</li>}
              </ul>
              <div className="ctas">
                <Link href="/contacto" className="btn">Pedir cita</Link>
                <Link href="/pisos" className="btn ghost dark">Ver pisos con tour 3D</Link>
              </div>
            </Reveal>
            <Reveal className="ofi-map" delay={120}>
              <iframe className="bigmap" title="Mapa de la oficina" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                src={`https://maps.google.com/maps?q=${mapQ}&z=16&output=embed`} />
            </Reveal>
          </div>
        </div>
      </section>
      <VenderCTA />
    </>
  );
}
