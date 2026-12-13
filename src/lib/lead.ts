export const TIPOS = ["Piso", "Casa o chalet", "Ático o dúplex", "Local u otro"] as const;
export const PLAZOS = ["Lo antes posible", "En 1 a 3 meses", "En 3 a 6 meses", "Solo quiero saber el precio"] as const;
export const ANUNCIADA = ["No, todavía no", "Sí, por mi cuenta", "Sí, con otra agencia"] as const;
export const MUNICIPIOS = [
  "Viladecans", "Gavà", "Castelldefels", "Sant Boi de Llobregat", "El Prat de Llobregat",
  "Cornellà de Llobregat", "L'Hospitalet de Llobregat", "Barcelona", "Sitges", "Begues", "Otro municipio",
] as const;

export type Lead = {
  tipo: string; municipio: string; cp: string; plazo: string; anunciada: string;
  nombre: string; telefono: string; email: string; consentimiento: boolean;
};

const has = (list: readonly string[], v: unknown) => typeof v === "string" && list.includes(v);

/** Devuelve el mensaje de error o null si el lead es válido. Se usa en cliente y servidor. */
export function validateLead(l: Partial<Lead>): string | null {
  if (!has(TIPOS, l.tipo)) return "Elige el tipo de vivienda.";
  if (!has(MUNICIPIOS, l.municipio)) return "Elige el municipio.";
  if (!/^08\d{3}$/.test(l.cp ?? "")) return "Escribe un código postal de Barcelona (08xxx).";
  if (!has(PLAZOS, l.plazo)) return "Elige cuándo quieres vender.";
  if (!has(ANUNCIADA, l.anunciada)) return "Indica si ya está anunciada.";
  if (!l.nombre?.trim() || l.nombre.length > 120) return "Escribe tu nombre.";
  if (!/^(\+34)?[6789]\d{8}$/.test(l.telefono ?? "")) return "Escribe un teléfono válido.";
  if (!/^\S+@\S+\.\S+$/.test(l.email ?? "") || (l.email ?? "").length > 200) return "Escribe un email válido.";
  if (l.consentimiento !== true) return "Necesitamos tu consentimiento para contactarte.";
  return null;
}

/** Puntuación simple de interés (0-100) para priorizar llamadas. */
export function scoreLead(l: Lead): number {
  let s = 40;
  s += { "Lo antes posible": 35, "En 1 a 3 meses": 25, "En 3 a 6 meses": 10 }[l.plazo] ?? 0;
  s += { "No, todavía no": 20, "Sí, por mi cuenta": 15 }[l.anunciada] ?? 0;
  if (l.municipio === "Viladecans") s += 5;
  return Math.min(100, s);
}
