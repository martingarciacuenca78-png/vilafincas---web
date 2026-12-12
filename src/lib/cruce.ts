import { EXTRAS, type Piso } from "./pisos";

/** Lo que busca un comprador (columnas busca_* de contactos). */
export type Busqueda = {
  busca_activa: boolean; busca_municipios: string[]; busca_tipos: string[]; busca_precio_min: number | null; busca_precio_max: number | null;
  busca_habitaciones: number | null; busca_m2: number | null; busca_extras: string[]; busca_notas: string | null;
};
export const BUSCA_COLS = "busca_activa,busca_municipios,busca_tipos,busca_precio_min,busca_precio_max,busca_habitaciones,busca_m2,busca_extras,busca_notas";
export const PISO_CRUCE_COLS = "id,slug,ref,titulo,tipo,municipio,barrio,precio,m2,habitaciones,banos,fotos,estado,publicado_at,ascensor,terraza,balcon,parking,trastero,piscina,aire,calefaccion";
export type PisoCruce = Pick<Piso, "id" | "slug" | "ref" | "titulo" | "tipo" | "municipio" | "barrio" | "precio" | "m2" | "habitaciones" | "banos" | "fotos" | "estado">
  & Record<(typeof EXTRAS)[number][0], boolean> & { publicado_at: string | null };

export const RELACIONES = {
  propietario: "Propietario", interesado: "Interesado", enviado: "Enviado", visitado: "Visitado", oferta: "Oferta", descartado: "Descartado",
} as const;
export type Relacion = keyof typeof RELACIONES;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** "Sant Boi" encaja con "Sant Boi de Llobregat"; "L'Hospitalet" con "L'Hospitalet de Llobregat". */
export const mismaZona = (buscada: string, municipio: string, barrio?: string | null) => {
  const b = norm(buscada), m = norm(municipio), br = norm(barrio ?? "");
  return !!b && (m.startsWith(b) || b.startsWith(m) || (br !== "" && (br === b || br.startsWith(b))));
};

export type Encaje = { encaja: boolean; puntos: number; motivos: string[]; fallos: string[] };
const eur = (n: number) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(n) + " €";

/** ¿Encaja este piso con lo que busca? Filtros duros (zona, tipo, precio, habitaciones…) con un pequeño margen. */
export function encaje(p: PisoCruce, b: Busqueda): Encaje {
  const motivos: string[] = [], fallos: string[] = [];
  let puntos = 100;
  if (b.busca_municipios.length) {
    if (b.busca_municipios.some((z) => mismaZona(z, p.municipio, p.barrio))) motivos.push(`zona ${p.municipio}`);
    else fallos.push(`está en ${p.municipio}`);
  }
  if (b.busca_tipos.length) {
    if (b.busca_tipos.includes(p.tipo)) motivos.push(p.tipo.toLowerCase());
    else fallos.push(`es ${p.tipo.toLowerCase()}`);
  }
  if (b.busca_precio_max && p.precio) {
    if (p.precio <= b.busca_precio_max) motivos.push(`dentro de presupuesto`);
    else if (p.precio <= b.busca_precio_max * 1.07) { puntos -= 20; motivos.push(`un poco por encima (${eur(p.precio - b.busca_precio_max)})`); }
    else fallos.push(`cuesta ${eur(p.precio)}`);
  }
  if (b.busca_precio_min && p.precio && p.precio < b.busca_precio_min * 0.85) { puntos -= 15; }
  if (b.busca_habitaciones && p.habitaciones != null) {
    if (p.habitaciones >= b.busca_habitaciones) motivos.push(`${p.habitaciones} hab.`);
    else fallos.push(`solo ${p.habitaciones} hab.`);
  }
  if (b.busca_m2 && p.m2) {
    if (p.m2 >= b.busca_m2) motivos.push(`${p.m2} m²`);
    else if (p.m2 >= b.busca_m2 * 0.9) { puntos -= 10; motivos.push(`${p.m2} m² (algo menos)`); }
    else fallos.push(`${p.m2} m²`);
  }
  for (const x of b.busca_extras) {
    const label = EXTRAS.find(([k]) => k === x)?.[1] ?? x;
    if (p[x as keyof PisoCruce] === true) motivos.push(label.toLowerCase());
    else { puntos -= 12; fallos.push(`sin ${label.toLowerCase()}`); }
  }
  // Los extras que faltan restan, pero no descartan; el resto sí.
  const duros = fallos.filter((f) => !f.startsWith("sin "));
  return { encaja: duros.length === 0 && puntos >= 60, puntos: Math.max(0, puntos), motivos, fallos };
}

/** Busca algo concreto: hace falta al menos zona, tipo o precio para cruzar. */
export const busquedaUtil = (b: Busqueda) =>
  b.busca_activa && (b.busca_municipios.length > 0 || b.busca_tipos.length > 0 || !!b.busca_precio_max);

export function textoWhatsApp(nombre: string, p: PisoCruce, url: string): string {
  const precio = p.precio ? `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(p.precio)} €` : "precio a consultar";
  const datos = [p.habitaciones ? `${p.habitaciones} hab.` : null, p.m2 ? `${p.m2} m²` : null].filter(Boolean).join(", ");
  return `Hola ${nombre.split(" ")[0]}, soy de VILAFINCAS. Tengo un piso que creo que te puede encajar: ${p.titulo} en ${p.barrio ? `${p.barrio}, ` : ""}${p.municipio}${datos ? ` (${datos})` : ""} por ${precio}. Aquí lo tienes: ${url}\n¿Te gustaría verlo?`;
}
export const waLink = (tel: string, texto: string) => {
  const t = tel.replace(/[^\d+]/g, "");
  const num = t.startsWith("+") ? t.slice(1) : t.length === 9 ? `34${t}` : t;
  return `https://wa.me/${num}?text=${encodeURIComponent(texto)}`;
};
