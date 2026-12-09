import Image from "next/image";
import Link from "next/link";
import Reveal from "./Reveal";
import Tilt from "./Tilt";
import { PHOTOS } from "@/lib/photos";

/** Apartado destacado que lleva a los propietarios a la página de valoración (/vender). */
export default function VenderCTA() {
  return (
    <section className="vcta" aria-labelledby="vcta-t">
      <Image src={PHOTOS.salon.src} alt="" fill sizes="100vw" className="bgimg" />
      <div className="shade" />
      <div className="wrap vcta-grid">
        <Reveal className="vcta-copy">
          <p className="kicker">¿Eres propietario?</p>
          <h2 id="vcta-t">¿Quieres vender tu casa? <em>Te decimos lo que vale.</em></h2>
          <p>Valoración gratuita y sin compromiso, con datos de ventas reales de tu calle. Te llamamos en menos de 24 horas.</p>
          <ul className="ticks">
            <li>Gratis y sin compromiso</li>
            <li>Plan de venta en 3 fases, por escrito</li>
            <li>Solo compradores con financiación comprobada</li>
          </ul>
          <div className="ctas">
            <Link href="/vender#valoracion" className="btn">Saber cuánto vale mi casa</Link>
            <Link href="/vender" className="btn ghost">Cómo vendemos</Link>
          </div>
        </Reveal>
        <Reveal className="vcta-visual" delay={150}>
          <Tilt className="vcta-card glass">
            <span className="vcta-step">Paso 1 de 5</span>
            <div className="bar" aria-hidden="true"><i style={{ width: "20%" }} /></div>
            <p className="q">¿Qué tipo de vivienda quieres vender?</p>
            <div className="opts">
              {["Piso", "Casa o chalet", "Ático o dúplex", "Local u otro"].map((o) => (
                <Link key={o} href="/vender#valoracion" className="opt">{o}</Link>
              ))}
            </div>
            <span className="glare" aria-hidden="true" />
          </Tilt>
        </Reveal>
      </div>
    </section>
  );
}
