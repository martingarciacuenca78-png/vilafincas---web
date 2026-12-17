import Image from "next/image";
import Link from "next/link";
import Reviews from "./Reviews";
import s from "./Showcase.module.css";

export default function Showcase() {
  return (
    <section className={s.intro} aria-labelledby="portada">
      <div className={s.copy}>
        <p className="vf-brow">Baix Llobregat · Barcelona</p>
        <h1 id="portada">Tu inmobiliaria<br /> en <em>Viladecans</em></h1>
        <p className={s.detail}>Te ayudamos a comprar o vender tu piso. Desde la primera visita hasta la firma, con el mismo equipo y a un paseo de casa.</p>
        <div className={s.actions}>
          <Link className="btn" href="/vender">Vender mi piso</Link>
          <Link className="btn ghost dark" href="/pisos">Ver viviendas</Link>
        </div>
        <Reviews />
      </div>
      <div className={s.street}>
        <Image src="/barrio/paseo.webp" alt="Imagen ilustrativa de una calle arbolada con balcones y comercios de barrio" fill preload sizes="(max-width: 760px) 100vw, 51vw" />
      </div>
    </section>
  );
}
