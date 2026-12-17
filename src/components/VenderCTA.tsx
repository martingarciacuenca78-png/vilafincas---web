import Image from "next/image";
import Link from "next/link";
import Reveal from "./Reveal";
import LeadForm from "./LeadForm";
import Reviews from "./Reviews";

export default function VenderCTA({ landing = false }: { landing?: boolean }) {
  const Heading = landing ? "h1" : "h2";
  return (
    <section className={`vcta${landing ? " vf-landing" : ""}`} aria-labelledby="vcta-t">
      <Image src="/barrio/salon.webp" alt="" fill sizes="100vw" className="bgimg" preload={landing} />
      <div className="shade" />
      <div className="wrap vcta-grid">
        <Reveal className="vcta-copy">
          <p className="vf-brow">Para propietarios</p>
          <Heading id="vcta-t">¿Cuánto vale <em>tu piso?</em></Heading>
          <p>Te llamamos en menos de 24 horas para conocer tu vivienda. En menos de 48 horas tendrás una valoración gratuita basada en ventas de tu zona.</p>
          <div className="vf-choices">
            <a className="btn" href="#valoracion">Hablar con un agente</a>
            <Link href="/valorar">Ver estimación online</Link>
          </div>
          <Reviews />
        </Reveal>
        <div className="ficha glass" id="valoracion" tabIndex={-1}>
          <h3>Valoración sin compromiso</h3>
          <LeadForm />
        </div>
      </div>
    </section>
  );
}
