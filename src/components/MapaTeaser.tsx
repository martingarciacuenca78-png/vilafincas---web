import Image from "next/image";
import Link from "next/link";
import s from "./MapaTeaser.module.css";

/** Banda de la portada que lleva al mapa 3D. */
export default function MapaTeaser() {
  return (
    <section className={s.banda} aria-labelledby="mapa-t">
      <Image src="/mapa/portada.jpg" alt="Viladecans en 3D, de noche, con las calles iluminadas" fill sizes="100vw" />
      <div className={s.texto}>
        <h2 id="mapa-t">Busca tu casa <em>desde el aire</em></h2>
        <p>Viladecans y Gavà en 3D, edificio a edificio. Toca el tuyo y mira cuánto puede valer tu piso.</p>
        <Link className="btn" href="/mapa">Abrir el mapa</Link>
      </div>
    </section>
  );
}
