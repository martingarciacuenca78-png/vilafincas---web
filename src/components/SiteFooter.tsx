import Link from "next/link";
import { SITE } from "@/lib/site";
import { ZONAS_SEO } from "@/lib/zonas-seo";
import Logo from "@/components/Logo";

export default function SiteFooter() {
  return (
    <footer className="sitefoot">
      <div className="wrap sf-grid">
        <div>
          <Link href="/" className="brand"><Logo /></Link>
          <p className="lema">Hogares felices.</p>
          <p>Inmobiliaria en {SITE.ciudad}. Compra y venta de viviendas en el Baix Llobregat y el área de Barcelona.</p>
        </div>
        <div>
          <h4>Web</h4>
          <Link href="/pisos">Pisos en venta</Link>
          <Link href="/vender">Vender mi vivienda</Link>
          <Link href="/quienes-somos">Quiénes somos</Link>
          <Link href="/oficina">Visita la oficina en 3D</Link>
          <Link href="/noticias">Noticias del mercado</Link>
          <Link href="/recomienda">Recomiéndanos</Link>
          <Link href="/contacto">Contacto</Link>
        </div>
        <div>
          <h4>Vender piso en</h4>
          {ZONAS_SEO.slice(0, 6).map((z) => <Link key={z.slug} href={`/vender-piso/${z.slug}`}>{z.nombre}</Link>)}
        </div>
        <div>
          <h4>Contacto</h4>
          {SITE.direccion && <span>{SITE.direccion}</span>}
          {SITE.telefono && <a href={`tel:${SITE.telefono.replace(/\s/g, "")}`}>{SITE.telefono}</a>}
          {SITE.email && <a href={`mailto:${SITE.email}`}>{SITE.email}</a>}
          {SITE.horario && <span>{SITE.horario}</span>}
          <Link href="/contacto">Escríbenos</Link>
        </div>
      </div>
      <div className="wrap sf-legal">
        <span>© {SITE.nombre}</span>
        <span>Aviso legal · <Link href="/privacidad">Política de privacidad</Link> · Cookies</span>
      </div>
    </footer>
  );
}
