/**
 * Valorador online gratuito: cálculo orientativo del precio de una vivienda.
 * Se usa en el servidor (/api/valorar); el cliente solo recibe el resultado.
 */

export const ESTADOS_VIV = ["A reformar", "Buen estado", "Reformado o a estrenar"] as const;
export const PLANTAS = ["Bajo", "1ª", "2ª", "3ª", "4ª o más", "Casa (sin planta)"] as const;
export const EXTRAS = ["Terraza", "Parking", "Trastero", "Piscina", "Jardín", "Aire acondicionado"] as const;

/** Precio de referencia (€/m²) por si aún no se ha ejecutado el SQL 0010 o falla la base de datos. */
export const PRECIOS_DEFECTO: Record<string, number> = {
  Viladecans: 3087, "Gavà": 4000, Castelldefels: 4553, "Sant Boi de Llobregat": 2900,
  "El Prat de Llobregat": 3250, "Cornellà de Llobregat": 3246, "L'Hospitalet de Llobregat": 3000,
  Barcelona: 5441, Sitges: 5500, Begues: 3300,
};

export type Vivienda = {
  tipo: string; m2: number; habitaciones: number; banos: number;
  planta: string; ascensor: boolean; estado_vivienda: string; extras: string[];
};

export type Valoracion = { min: number; max: number; medio: number; eurM2: number };

const has = (list: readonly string[], v: unknown) => typeof v === "string" && list.includes(v);

export function validateVivienda(v: Partial<Vivienda>): string | null {
  if (!Number.isInteger(v.m2) || v.m2! < 20 || v.m2! > 1500) return "Escribe los metros cuadrados (entre 20 y 1.500).";
  if (!Number.isInteger(v.habitaciones) || v.habitaciones! < 0 || v.habitaciones! > 15) return "Indica las habitaciones.";
  if (!Number.isInteger(v.banos) || v.banos! < 1 || v.banos! > 10) return "Indica los baños.";
  if (!has(PLANTAS, v.planta)) return "Elige la planta.";
  if (!has(ESTADOS_VIV, v.estado_vivienda)) return "Elige el estado de la vivienda.";
  if (!Array.isArray(v.extras) || v.extras.some((e) => !has(EXTRAS, e))) return "Extras no válidos.";
  return null;
}

const redondear = (n: number) => Math.round(n / 1000) * 1000;

/**
 * Precio orientativo. El €/m² de referencia es precio medio de oferta en portales;
 * se descuenta un margen de negociación y se ajusta por tipo, estado, planta y extras.
 */
export function valorar(v: Vivienda, eurM2: number): Valoracion {
  let f = 1;
  f *= { "Casa o chalet": 1.05, "Ático o dúplex": 1.1, "Local u otro": 0.75 }[v.tipo] ?? 1;
  f *= { "A reformar": 0.85, "Reformado o a estrenar": 1.1 }[v.estado_vivienda] ?? 1;
  const alta = ["2ª", "3ª", "4ª o más"].includes(v.planta);
  if (v.planta === "Bajo") f *= 0.94;
  else if (alta && !v.ascensor) f *= v.planta === "2ª" ? 0.93 : 0.86;
  else if (v.planta === "4ª o más" && v.ascensor) f *= 1.03;
  const bonus: Record<string, number> = { Terraza: 0.04, Parking: 0.05, Trastero: 0.015, Piscina: 0.04, "Jardín": 0.03, "Aire acondicionado": 0.01 };
  f *= 1 + v.extras.reduce((s, e) => s + (bonus[e] ?? 0), 0);
  // Pisos muy pequeños valen más por m²; muy grandes, menos.
  if (v.m2 < 50) f *= 1.05;
  else if (v.m2 > 150) f *= 0.93;
  const medio = redondear(eurM2 * v.m2 * f * 0.95);
  return { medio, min: redondear(medio * 0.92), max: redondear(medio * 1.08), eurM2 };
}

/** Origen del lead: "valorador" o "valorador:<campaña>" (para medir QR, carteles, etc.). */
export function origenValorador(o: unknown): string {
  const c = typeof o === "string"
    ? o.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 40)
    : "";
  return c ? `valorador:${c}` : "valorador";
}

export const euros = (n: number) => new Intl.NumberFormat("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions).format(n) + " €";
