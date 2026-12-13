import Image from "next/image";
import Link from "next/link";
import Tilt from "./Tilt";
import Icon from "./Icon";
import { lugarTxt, precioTxt, type Piso } from "@/lib/pisos";

/** Tarjeta de vivienda con relieve 3D. */
export default function PisoCard({ p, priority = false }: { p: Piso; priority?: boolean }) {
  return (
    <Tilt className="pcard">
      <Link href={`/pisos/${p.slug}`} className="pcard-link">
        <div className="pcard-img">
          {p.fotos[0] ? (
            <Image src={p.fotos[0]} alt={p.titulo} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw" priority={priority} />
          ) : <div className="nophoto">Sin fotos</div>}
          <div className="badges">
            {p.ejemplo && <span className="badge ej">Ejemplo</span>}
            {p.estado === "reservado" && <span className="badge res">Reservado</span>}
            <span className="badge">{p.tipo}</span>
            {p.tour_url && <span className="badge tour3d">Tour 3D</span>}
          </div>
          <span className="pcard-price">{precioTxt(p)}</span>
        </div>
        <div className="pcard-body">
          <h3>{p.titulo}</h3>
          <p className="pcard-loc"><Icon name="pin" size={16} /> {lugarTxt(p)}</p>
          <ul className="pcard-feat">
            {p.m2 ? <li><Icon name="area" size={16} /> {p.m2} m²</li> : null}
            {p.habitaciones ? <li><Icon name="bed" size={16} /> {p.habitaciones} hab.</li> : null}
            {p.banos ? <li><Icon name="bath" size={16} /> {p.banos} {p.banos > 1 ? "baños" : "baño"}</li> : null}
          </ul>
        </div>
      </Link>
      <span className="glare" aria-hidden="true" />
    </Tilt>
  );
}
