import Image from "next/image";
import Link from "next/link";
import NoticiaCard from "@/components/NoticiaCard";
import PisoCard from "@/components/PisoCard";
import Reveal from "@/components/Reveal";
import MapaTeaser from "@/components/MapaTeaser";
import SearchBar from "@/components/SearchBar";
import TownGuide from "@/components/TownGuide";
import Showcase from "@/components/Showcase";
import VenderCTA from "@/components/VenderCTA";
import { NOTICIAS } from "@/lib/noticias";
import { getPisosWeb } from "@/lib/pisos-data";
import { ZONAS_SEO } from "@/lib/zonas-seo";
import { PHOTOS } from "@/lib/photos";

const collections = [
  { title: "Con balcón", filter: "extra=balcon", photo: PHOTOS.hero.src },
  { title: "3 o más habitaciones", filter: "hab=3", photo: PHOTOS.interior.src },
  { title: "Con terraza", filter: "extra=terraza", photo: PHOTOS.terraza.src },
];

export default async function Home() {
  const { pisos, ejemplos } = await getPisosWeb();
  const preferencias = ejemplos || !pisos.length;
  const destacados = [...pisos.filter(p => p.destacado), ...pisos.filter(p => !p.destacado)].slice(0, 6);
  const municipios = [...new Set([...ZONAS_SEO.map(z => z.nombre), ...pisos.map(p => p.municipio)])].sort();

  return (
    <>
      <Showcase />
      <SearchBar municipios={municipios} />
      <section className="vf-selection" id="destacados">
        <div className="wrap">
          <Reveal className="sec-head">
            <div>
              <p className="vf-brow">{preferencias ? "Búsquedas frecuentes" : "Selección Vilafincas"}</p>
              <h2>{preferencias ? <>¿Qué buscas en <em>tu piso?</em></> : <>Viviendas <em>destacadas</em></>}</h2>
            </div>
            <Link href={preferencias ? "/busco" : "/pisos"} className="more">{preferencias ? "Avísame cuando entre uno" : "Ver catálogo"}</Link>
          </Reveal>
          <div className={preferencias ? "vf-collections" : "pgrid"}>
            {preferencias ? collections.map((item, i) => (
              <Reveal key={item.title} delay={i * 90}>
                <Link className="vf-collection" href={`/pisos?${item.filter}`}>
                  <Image src={item.photo} alt="" fill sizes="(max-width: 700px) 90vw, 35vw" />
                  <span>{item.title}</span>
                </Link>
              </Reveal>
            )) : destacados.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 90}><PisoCard p={p} /></Reveal>
            ))}
          </div>
        </div>
      </section>
      <MapaTeaser />
      <VenderCTA />
      <TownGuide />
      <section className="sec light news-home">
        <div className="wrap">
          <Reveal className="sec-head">
            <div>
              <p className="vf-brow">Actualidad inmobiliaria</p>
              <h2>Lo último del <em>mercado</em></h2>
            </div>
            <Link href="/noticias" className="more">Ver todas las noticias</Link>
          </Reveal>
          <div className="ngrid">
            {NOTICIAS.slice(0, 3).map((n, i) => (
              <Reveal key={n.id} delay={i * 90}><NoticiaCard n={n} /></Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="cierre vf-close">
        <Reveal className="wrap cierre-copy">
          <h2>¿Hablamos en <em>la oficina?</em></h2>
          <p className="lead-c">Cuéntanos qué necesitas. Te atendemos en el número 125 de la calle Mare de Déu de Montserrat, en Viladecans.</p>
          <Link href="/oficina#cita" className="btn">Pedir cita</Link>
        </Reveal>
      </section>
    </>
  );
}
