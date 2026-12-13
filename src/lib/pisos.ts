export const TIPOS_PISO = ["Piso", "Ático", "Dúplex", "Casa", "Planta baja", "Estudio", "Local"] as const;
export const ESTADOS_PISO = ["borrador", "publicado", "reservado", "vendido"] as const;
export type EstadoPiso = (typeof ESTADOS_PISO)[number];
export const ESTADO_PISO_LABEL: Record<EstadoPiso, string> = {
  borrador: "Borrador (no se ve)", publicado: "Publicado", reservado: "Reservado", vendido: "Vendido (no se ve)",
};
export const EXTRAS = [
  ["ascensor", "Ascensor"], ["terraza", "Terraza"], ["balcon", "Balcón"], ["parking", "Parking"],
  ["trastero", "Trastero"], ["piscina", "Piscina"], ["aire", "Aire acondicionado"], ["calefaccion", "Calefacción"],
] as const;
export type Extra = (typeof EXTRAS)[number][0];

export type Piso = {
  id: string; slug: string; ref: string | null; titulo: string; tipo: string; municipio: string; barrio: string | null;
  precio: number | null; m2: number | null; habitaciones: number | null; banos: number | null; planta: string | null;
  cert_energetico: string | null; descripcion: string | null; fotos: string[]; destacado: boolean; estado: EstadoPiso;
  tour_url?: string | null; ejemplo?: boolean;
} & Record<Extra, boolean>;

/** Columnas sin el tour 3D (por si aún no se ha ejecutado el SQL 0005_tour_3d.sql). */
export const PISO_COLS_BASE =
  "id,slug,ref,titulo,tipo,municipio,barrio,precio,m2,habitaciones,banos,planta,cert_energetico,descripcion,fotos,destacado,estado,ascensor,terraza,balcon,parking,trastero,piscina,aire,calefaccion";
export const PISO_COLS = `${PISO_COLS_BASE},tour_url`;

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
export const precioTxt = (p: Piso) => (p.precio ? eur.format(p.precio) : "Consultar precio");
export const lugarTxt = (p: Piso) => (p.barrio ? `${p.barrio}, ${p.municipio}` : p.municipio);

export function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

/* ---------- Pisos de EJEMPLO: se muestran solo mientras no haya pisos reales publicados ---------- */
import { TOUR_EJEMPLO } from "./tour";
const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80`;
const base = { ref: null, planta: null, cert_energetico: "En trámite", destacado: true, estado: "publicado" as const, ejemplo: true,
  ascensor: false, terraza: false, balcon: false, parking: false, trastero: false, piscina: false, aire: false, calefaccion: false };

export const EJEMPLOS: Piso[] = [
  { ...base, id: "ej-1", slug: "ejemplo-piso-viladecans-centro", titulo: "Piso luminoso junto a la Rambla", tipo: "Piso", municipio: "Viladecans", barrio: "Centre",
    tour_url: TOUR_EJEMPLO, precio: 239000, m2: 85, habitaciones: 3, banos: 1, planta: "3.ª", ascensor: true, balcon: true, calefaccion: true,
    descripcion: "Piso exterior de 3 habitaciones a dos minutos de la Rambla de Viladecans. Salón comedor con salida a balcón, cocina independiente equipada y baño completo con plato de ducha. Finca con ascensor, cerca de escuelas, mercado y transporte público.\n\nIdeal como primera vivienda o para familias que buscan estar en el centro.",
    fotos: [u("1493809842364-78817add7ffb"), u("1484154218962-a197022b5858"), u("1598928506311-c55ded91a20c"), u("1552321554-5fefe8c9ef14"), u("1545324418-cc1a3fa10c00")] },
  { ...base, id: "ej-2", slug: "ejemplo-atico-castelldefels", titulo: "Ático con terraza cerca de la playa", tipo: "Ático", municipio: "Castelldefels", barrio: "Can Bou",
    tour_url: TOUR_EJEMPLO, precio: 325000, m2: 70, habitaciones: 2, banos: 1, planta: "Ático", ascensor: true, terraza: true, aire: true, parking: true,
    descripcion: "Ático de 2 habitaciones con terraza de 25 m² y mucha luz natural, a diez minutos andando de la playa de Castelldefels. Cocina abierta al salón, dormitorio principal con armario empotrado y plaza de parking incluida en el precio.",
    fotos: [u("1600210492486-724fe5c67fb0"), u("1617806118233-18e1de247200"), u("1505691938895-1758d7feb511"), u("1621550174911-5f090dda1313")] },
  { ...base, id: "ej-3", slug: "ejemplo-piso-gava-familias", titulo: "Piso amplio para familias", tipo: "Piso", municipio: "Gavà", barrio: "Centre",
    precio: 289000, m2: 105, habitaciones: 4, banos: 2, planta: "1.ª", ascensor: true, balcon: true, trastero: true, calefaccion: true,
    descripcion: "Piso de 105 m² con 4 habitaciones y 2 baños, en una calle tranquila del centro de Gavà. Salón de 25 m², cocina con galería y trastero en la misma finca. Muy cerca de colegios, del CAP y de la estación de Rodalies.",
    fotos: [u("1586023492125-27b2c045efd7"), u("1595526114035-0d45ed16cfbf"), u("1600566753190-17f0baa2a6c3"), u("1584622650111-993a426fbf0a"), u("1574362848149-11496d93a7c7")] },
  { ...base, id: "ej-4", slug: "ejemplo-piso-sant-boi", titulo: "Piso reformado listo para entrar", tipo: "Piso", municipio: "Sant Boi de Llobregat", barrio: "Marianao",
    precio: 185000, m2: 62, habitaciones: 2, banos: 1, planta: "2.ª", destacado: false, aire: true,
    descripcion: "Piso de 2 habitaciones totalmente reformado: suelos nuevos, ventanas de aluminio con doble cristal y cocina a estrenar. Muy bien comunicado con Barcelona y con todos los servicios a pie de calle.",
    fotos: [u("1502672260266-1c1ef2d93688"), u("1630699144867-37acec97df5a"), u("1588854337236-6889d631faa8"), u("1552321554-5fefe8c9ef14")] },
  { ...base, id: "ej-5", slug: "ejemplo-piso-hospitalet", titulo: "Piso con balcón en Collblanc", tipo: "Piso", municipio: "L'Hospitalet de Llobregat", barrio: "Collblanc",
    precio: 249000, m2: 78, habitaciones: 3, banos: 1, planta: "4.ª", destacado: false, ascensor: true, balcon: true,
    descripcion: "Piso de 3 habitaciones con balcón a calle peatonal, a un paso del metro (L5) y del Camp Nou. Cocina equipada, baño reformado y calefacción. Buena inversión o vivienda habitual.",
    fotos: [u("1522708323590-d24dbb6b0267"), u("1536376072261-38c75010e6c9"), u("1484154218962-a197022b5858"), u("1460317442991-0ec209397118")] },
  { ...base, id: "ej-6", slug: "ejemplo-piso-barcelona-sants", titulo: "Piso en Sants, cerca de la estación", tipo: "Piso", municipio: "Barcelona", barrio: "Sants",
    precio: 345000, m2: 68, habitaciones: 2, banos: 1, planta: "Principal", destacado: false, ascensor: true, balcon: true, aire: true, calefaccion: true,
    descripcion: "Piso de 2 habitaciones en finca clásica con techos altos y suelos hidráulicos originales. Salón con balcón, cocina office y baño completo. A cinco minutos de la estación de Sants.",
    fotos: [u("1567767292278-a4f21aa2d36e"), u("1554995207-c18c203602cb"), u("1513694203232-719a280e022f"), u("1584622650111-993a426fbf0a"), u("1583422409516-2895a77efded")] },
];

