import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import FloatingSell from "@/components/FloatingSell";
import { siteUrl } from "@/lib/email";
import { SITE } from "@/lib/site";
import { ZONAS_SEO } from "@/lib/zonas-seo";

/** Ficha de empresa para Google (schema.org). Solo incluye los datos reales que estén rellenos en SITE. */
function negocioJsonLd() {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: SITE.nombre,
    url: siteUrl(),
    address: { "@type": "PostalAddress", addressLocality: "Viladecans", postalCode: "08840", addressRegion: "Barcelona", addressCountry: "ES", ...(SITE.direccion ? { streetAddress: SITE.direccion.split(",").slice(0, 2).join(",").trim() } : {}) },
    areaServed: ZONAS_SEO.map((z) => ({ "@type": "City", name: z.nombre })),
  };
  if (SITE.telefono) data.telephone = `+34 ${SITE.telefono}`;
  if (SITE.email) data.email = SITE.email;
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default function WebLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: negocioJsonLd() }} />
      <SiteNav />
      <main className="lux">{children}</main>
      <FloatingSell />
      <SiteFooter />
    </>
  );
}
