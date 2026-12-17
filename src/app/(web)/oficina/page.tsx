import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";
import Icon from "@/components/Icon";
import TourViewer from "@/components/TourViewer";
import { PHOTOS } from "@/lib/photos";
import { SITE } from "@/lib/site";
import { tourEmbed } from "@/lib/tour";

export const metadata: Metadata = {
  title: "Nuestra oficina · Vilafincas Viladecans",
  description: "Consulta el horario de Vilafincas en Viladecans, encuentra cómo llegar y pide cita con el equipo.",
};

export default function Oficina() {
  const tour = tourEmbed(SITE.tourOficina);
  const mapQ = encodeURIComponent(SITE.direccion ?? "Viladecans, Barcelona");
  return (
    <section className="wrap vf-office">
      <div className="ofi-grid">
        <div className="ofi-info">
          <p className="vf-brow">Nuestra oficina</p>
          <h1>Ven a vernos a <em>Viladecans</em></h1>
          <ul className="ofi-list">
            {SITE.direccion && <li><Icon name="pin" /> {SITE.direccion}</li>}
            {SITE.telefono && <li><Icon name="phone" /> <a href={`tel:+34${SITE.telefono.replace(/\s/g, "")}`}>{SITE.telefono}</a></li>}
            {SITE.horario && <li><Icon name="clock" /> {SITE.horario}</li>}
          </ul>
          <a className="more" target="_blank" rel="noopener noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&destination=${mapQ}`}>Cómo llegar</a>
          <iframe className="bigmap" title="Mapa de la oficina" loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
            src={`https://maps.google.com/maps?q=${mapQ}&z=16&output=embed`} />
        </div>
        <div className="ficha glass" id="cita">
          <h2>Solicitar una cita</h2>
          <p>Indica cuándo te viene bien pasar. Te llamaremos para confirmar el día y la hora.</p>
          <ContactForm cita />
        </div>
      </div>
      {tour && <TourViewer tour={tour} poster={PHOTOS.interior.src} titulo="Oficina Vilafincas" />}
    </section>
  );
}
