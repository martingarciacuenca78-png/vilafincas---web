import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/email";
import { getPisosWeb } from "@/lib/pisos-data";
import { ZONAS_SEO } from "@/lib/zonas-seo";
import { NOTICIAS } from "@/lib/noticias";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const fijas = ["", "/vender", "/valorar", "/mapa", "/busco", "/pisos", "/quienes-somos", "/oficina", "/contacto", "/recomienda", "/noticias"].map((p) => ({
    url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" || p === "/vender" || p === "/valorar" || p === "/mapa" ? 1 : 0.7,
  }));
  const zonas = ZONAS_SEO.map((z) => ({ url: `${base}/vender-piso/${z.slug}`, changeFrequency: "monthly" as const, priority: 0.8 }));
  const noticias = NOTICIAS.map((n) => ({ url: `${base}/noticias/${n.id}`, changeFrequency: "monthly" as const, priority: 0.5 }));
  const { pisos, ejemplos } = await getPisosWeb();
  const fichas = ejemplos ? [] : pisos.map((p) => ({ url: `${base}/pisos/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.6 }));
  return [...fijas, ...zonas, ...noticias, ...fichas];
}
