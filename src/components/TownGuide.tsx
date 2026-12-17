"use client";

import Link from "next/link";
import { useState } from "react";
import Icon from "./Icon";
import { ZONAS_SEO } from "@/lib/zonas-seo";
import s from "./TownGuide.module.css";

const notes: Record<string, string> = {
  viladecans: "¿Te gustaría vivir junto a la Rambla Modolell o prefieres tener cerca el parque del Torrent Ballester? En la oficina podemos comparar contigo pisos de ambas zonas.",
  gava: "Vivir en el centro y vivir en Gavà Mar implica desplazamientos distintos. Cuéntanos dónde trabajas y qué servicios te gustaría tener a pie.",
  castelldefels: "Si buscas cerca de la playa, podemos revisar contigo el aparcamiento, los gastos de comunidad y las conexiones que usarás a diario.",
  "sant-boi-de-llobregat": "¿Buscas en Marianao o cerca del centro? Si te mueves con carrito, revisamos contigo el acceso desde la calle hasta el ascensor.",
  "el-prat-de-llobregat": "Si vas a trabajar en transporte público, dinos qué estación utilizas. Te ayudamos a buscar por calles y a comparar los trayectos.",
  "cornella-de-llobregat": "¿Te viene mejor el metro o el tranvía? Podemos ajustar la búsqueda al recorrido que haces cada mañana.",
  "hospitalet-de-llobregat": "Desde Collblanc hasta el centro, la calle y la planta pueden cambiar mucho la luz y el ruido del piso. Te ayudamos a comprobarlo en la visita.",
  barcelona: "Dinos el barrio y las líneas de metro que te interesan. Si necesitas ascensor o un espacio para trabajar en casa, lo tendremos en cuenta desde el principio.",
  sitges: "Para vivir todo el año, conviene visitar el entorno a distintas horas. Te ayudamos a comparar las viviendas por orientación y cercanía a los servicios.",
  begues: "Si buscas una casa con jardín, podemos comparar el espacio exterior, el mantenimiento y el trayecto al centro desde cada vivienda.",
};

export default function TownGuide() {
  const [town, setTown] = useState(ZONAS_SEO[0]);
  return (
    <section id="zonas" className={`wrap ${s.guide}`}>
      <div>
        <p className="vf-brow">Desde Viladecans</p>
        <h2>¿Qué zona <em>te interesa?</em></h2>
        <div className={s.towns} role="group" aria-label="Elige un municipio">
          {ZONAS_SEO.map(z => (
            <button type="button" key={z.slug} aria-pressed={town.slug === z.slug}
              onClick={() => setTown(z)} aria-controls="zona-info">
              {z.nombre}{town.slug === z.slug && <Icon name="check" size={17} />}
            </button>
          ))}
        </div>
      </div>
      <div className={s.info} id="zona-info" aria-live="polite">
        <Icon name="pin" size={32} />
        <h3>{town.nombre}</h3>
        <p>{notes[town.slug] ?? town.nota}</p>
        <Link className="btn" href={`/pisos?municipio=${encodeURIComponent(town.nombre)}`}>Buscar vivienda</Link>
        <Link className="more" href={`/vender-piso/${town.slug}`}>Vender aquí</Link>
      </div>
    </section>
  );
}
