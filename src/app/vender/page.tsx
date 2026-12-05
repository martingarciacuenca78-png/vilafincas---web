import type { Metadata } from "next";
import LeadForm from "@/components/LeadForm";

export const metadata: Metadata = {
  title: "Vende tu vivienda en Viladecans y Barcelona · VILAFINCAS",
  description: "Valoración gratuita y plan de venta en 3 fases para propietarios en Viladecans y el área de Barcelona.",
};

export default function VenderPage() {
  return (
    <>
<nav aria-label="Principal">
  <div className="logo">VILA<span>FINCAS</span></div>
  <a className="tel" href="#valoracion">Valoración gratuita</a>
</nav>

<header className="hero band">
  <div className="in">
    <div>
      <h1>Vende tu vivienda en Viladecans y Barcelona al mejor precio, sin perder meses</h1>
      <p className="lead">Te decimos lo que vale de verdad tu casa y cómo la vamos a vender, paso a paso. Sin compromiso y en menos de 48 horas.</p>
      <div className="video" role="img" aria-label="Espacio para el vídeo de presentación">
        <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect y="150" width="400" height="75" fill="#0a3561"/>
          <g fill="#1d5f9c"><rect x="30" y="90" width="50" height="70"/><rect x="95" y="60" width="40" height="100"/><rect x="150" y="100" width="70" height="60"/><rect x="235" y="70" width="45" height="90"/><rect x="295" y="95" width="80" height="65"/></g>
          <g fill="#2a74b8" opacity=".7"><rect x="40" y="100" width="8" height="10"/><rect x="58" y="100" width="8" height="10"/><rect x="105" y="72" width="8" height="10"/><rect x="118" y="72" width="8" height="10"/><rect x="245" y="82" width="8" height="10"/><rect x="262" y="82" width="8" height="10"/><rect x="310" y="108" width="8" height="10"/><rect x="330" y="108" width="8" height="10"/></g>
          <circle cx="340" cy="45" r="18" fill="#e8602c" opacity=".85"/>
        </svg>
        <div className="play" aria-hidden="true"></div>
        <div className="vcap">Aquí irá el vídeo de 2–3 min de tu padre explicando el método</div>
      </div>
      <ul className="ticks">
        <li>Valoración profesional basada en ventas reales de tu zona</li>
        <li>Plan de marketing propio para tu vivienda: fotos, vídeo y anuncios</li>
        <li>Solo te presentamos compradores con financiación comprobada</li>
      </ul>
    </div>

    <section className="ficha" id="valoracion" aria-labelledby="ft">
      <h2 id="ft">Solicita tu valoración gratuita</h2>
      <LeadForm />
    </section>
  </div>
</header>

<section className="band sand">
  <div className="in">
    <h2>Nuestro método de venta en 3 fases</h2>
    <p>Así sabes en todo momento qué estamos haciendo con tu vivienda y por qué.</p>
    <div className="fases">
      <article className="fase"><div className="n">1</div><h3>Valoración y estrategia</h3><ul><li>Visita y estudio de precios reales de la zona</li><li>Precio de salida recomendado, con datos</li><li>Plan y plazos por escrito</li></ul></article>
      <article className="fase"><div className="n">2</div><h3>Marketing de tu vivienda</h3><ul><li>Fotografía profesional y vídeo</li><li>Portales inmobiliarios y anuncios en redes</li><li>Informe de visitas y contactos cada semana</li></ul></article>
      <article className="fase"><div className="n">3</div><h3>Venta segura</h3><ul><li>Filtramos compradores y su financiación</li><li>Negociación para conseguir el mejor precio</li><li>Acompañamiento hasta la firma en notaría</li></ul></article>
    </div>
  </div>
</section>

<section className="band">
  <div className="in split">
    <div>
      <h2>Desde Viladecans, en toda el área de Barcelona</h2>
      <p>Tenemos la oficina en Viladecans y vendemos viviendas en toda la provincia. Conocemos el mercado de cada barrio.</p>
      <div className="zonas"><span>Viladecans</span><span>Gavà</span><span>Castelldefels</span><span>Sant Boi</span><span>El Prat</span><span>Cornellà</span><span>L&apos;Hospitalet</span><span>Barcelona ciudad</span></div>
    </div>
    <svg className="map" viewBox="0 0 400 260" role="img" aria-label="Esquema del área de Barcelona con Viladecans destacado">
      <rect width="400" height="260" rx="14" fill="var(--sand)"/>
      <path d="M0 200 C80 190 140 230 220 205 S340 140 400 120 V260 H0Z" fill="#7fb2dd" opacity=".55"/>
      <path d="M40 40 L360 40 L380 110 L250 190 L120 210 L30 150Z" fill="var(--card)" stroke="var(--line)" strokeWidth="2"/>
      <circle cx="300" cy="105" r="9" fill="var(--sea)"/><text x="300" y="86" textAnchor="middle" fontSize="13" fill="var(--ink)" fontFamily="Inter">Barcelona</text>
      <circle cx="170" cy="170" r="13" fill="#e8602c"/><circle cx="170" cy="170" r="26" fill="none" stroke="#e8602c" strokeWidth="2" opacity=".5"/>
      <text x="170" y="138" textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)" fontFamily="Inter">Viladecans</text>
      <text x="200" y="245" textAnchor="middle" fontSize="12" fill="#0b3d6e" fontFamily="Inter">Mar Mediterráneo</text>
    </svg>
  </div>
</section>

<section className="band sand">
  <div className="in">
    <h2>Lo que dicen nuestros clientes</h2>
    <div className="ph">Aquí irán opiniones reales de clientes de VILAFINCAS (por ejemplo, reseñas de Google con su permiso). No usaremos testimonios inventados.</div>
  </div>
</section>

<section className="band">
  <div className="in">
    <h2>Preguntas frecuentes</h2>
    <details><summary>¿La valoración tiene algún coste?</summary><p>No. Es gratuita y sin compromiso de venta.</p></details>
    <details><summary>¿Tengo que firmar exclusiva?</summary><p>Te explicaremos las ventajas de la exclusiva en la visita, pero la decisión es tuya.</p></details>
    <details><summary>¿Cuánto se tarda en vender?</summary><p>Depende de la zona y del precio. En la valoración te daremos un plazo realista basado en ventas recientes cercanas.</p></details>
    <details><summary>¿Qué hacéis con mis datos?</summary><p>Solo los usamos para contactarte sobre tu valoración. Puedes pedir que los borremos cuando quieras.</p></details>
  </div>
</section>

<section className="band cta">
  <div className="in">
    <h2>¿Cuánto vale tu casa hoy?</h2>
    <p>Rellena la ficha en un minuto y te llamamos para concertar la visita.</p>
    <a className="btn link" href="#valoracion" >Pedir mi valoración</a>
  </div>
</section>

<footer><div className="in"><span>© VILAFINCAS · Viladecans (Barcelona)</span><span>Aviso legal · Política de privacidad · Cookies</span></div></footer>
    </>
  );
}
