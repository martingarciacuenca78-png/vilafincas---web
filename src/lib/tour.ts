/**
 * Tours 3D / visitas virtuales.
 * Se acepta el enlace (o el código <iframe>) que dan Matterport, Kuula, CloudPano, Momento360, etc.,
 * o el enlace directo a una foto 360 (JPG/PNG/WebP equirectangular), que se abre con el visor propio.
 */

/** Tour de ejemplo (casa de demostración pública de Matterport) mientras no haya tours propios. */
export const TOUR_EJEMPLO = "https://my.matterport.com/show/?m=SxQL3iGyoDo";

export type Tour = { src: string; proveedor: string };

/** Saca la URL del src si han pegado el código <iframe> completo. */
export function limpiarTourUrl(raw: string | null | undefined): string | null {
  let s = String(raw ?? "").trim();
  if (!s) return null;
  const m = s.match(/src\s*=\s*["']([^"']+)["']/i);
  if (m) s = m[1];
  s = s.replace(/&amp;/g, "&");
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Convierte el enlace guardado en la dirección que se mete en el visor. */
export function tourEmbed(raw: string | null | undefined): Tour | null {
  const url = limpiarTourUrl(raw);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, "");
  if (/\.(jpe?g|png|webp)$/i.test(u.pathname)) {
    return { src: `/pannellum/visor.htm?panorama=${encodeURIComponent(url)}&autoLoad=true&autoRotate=-2`, proveedor: "Foto 360" };
  }
  if (host.endsWith("matterport.com")) {
    if (!u.searchParams.has("play")) u.searchParams.set("play", "1");
    return { src: u.toString(), proveedor: "Matterport" };
  }
  if (host.endsWith("kuula.co")) return { src: url, proveedor: "Kuula" };
  if (host.endsWith("cloudpano.com")) return { src: url, proveedor: "CloudPano" };
  if (host.endsWith("momento360.com")) return { src: url, proveedor: "Momento360" };
  return { src: url, proveedor: host };
}
