/**
 * Dossier de captación: lo que se enseña al propietario en la cita para conseguir el encargo en exclusiva.
 * Los datos se guardan en la tabla dossiers (columna datos, JSON). Si aún no se ha guardado, se prepara
 * un borrador con lo que ya sabe el CRM: valoración online, piso vinculado y precio de la zona.
 */
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { compradoresBuscando } from "./cruce-data";
import { encaje, mismaZona, type PisoCruce } from "./cruce";
import { EXTRAS } from "./pisos";
import { PRECIOS_DEFECTO, valorar } from "./valorador";

export type Testigo = { texto: string; m2: number | null; precio: number | null; situacion: "en venta" | "vendido" | "" };

/** Lo que hace la agencia para vender. Se puede quitar lo que no se vaya a hacer en ese piso. */
export const SERVICIOS = {
  fotos: { t: "Fotografías cuidadas", p: "Preparamos la vivienda y hacemos un reportaje con luz natural que destaque lo mejor de cada estancia." },
  tour: { t: "Tour virtual 3D", p: "El comprador recorre su casa desde el móvil antes de venir. Llegan a la visita más convencidos y se evitan visitas en balde." },
  web: { t: "Web propia y portales", p: "Ficha completa en vilafincas y en los principales portales, con el mismo precio y la misma información en todos." },
  compradores: { t: "Nuestra base de compradores", p: "El CRM cruza su vivienda con las personas que ya nos han pedido algo así y les avisamos el primer día." },
  redes: { t: "Anuncios en redes sociales", p: "Campañas en Facebook e Instagram dirigidas a personas que buscan vivienda en la zona." },
  filtro: { t: "Visitas con compradores filtrados", p: "Antes de enseñar su casa comprobamos qué busca cada comprador y cómo lo va a pagar." },
  informe: { t: "Informe semanal", p: "Cada lunes le enviamos por email cuántas personas han visto el anuncio, los contactos, las visitas y lo que han opinado." },
  notaria: { t: "Acompañamiento hasta notaría", p: "Revisamos documentación y cargas, preparamos las arras y le acompañamos hasta la firma." },
} as const;
export type Servicio = keyof typeof SERVICIOS;
export const SERVICIOS_KEYS = Object.keys(SERVICIOS) as Servicio[];

export type DossierDatos = {
  direccion: string | null;
  municipio: string;
  tipo: string;
  m2: number | null;
  habitaciones: number | null;
  banos: number | null;
  planta: string | null;
  ascensor: boolean | null;
  estado: string | null;
  extras: string[];
  foto: string | null;
  precio_min: number | null;
  precio_max: number | null;
  precio_salida: number | null;
  eur_m2_zona: number | null;
  testigos: Testigo[];
  servicios: Servicio[];
  honorarios: string | null;
  exclusiva_meses: number | null;
  agente_nombre: string | null;
  agente_tel: string | null;
  nota: string | null;
  google: string | null;
  experiencia: string | null;
};

export type Dossier = {
  id: string; created_at: string; updated_at: string; contacto_id: string; piso_id: string | null; token: string;
  datos: DossierDatos; aperturas: number; abierto_at: string | null;
};

export const DOSSIER_COLS = "id,created_at,updated_at,contacto_id,piso_id,token,datos,aperturas,abierto_at";
export const MAX_TESTIGOS = 5;
export const nuevoToken = () => randomBytes(16).toString("base64url");
export const tokenValido = (t: string) => /^[A-Za-z0-9_-]{20,40}$/.test(t);

/** Precio de la zona (€/m²) de la tabla precios_zona o, si falta, el de referencia del valorador. */
export async function eurM2Zona(db: SupabaseClient, municipio: string): Promise<number | null> {
  const { data } = await db.from("precios_zona").select("municipio,eur_m2");
  const filas = (data ?? []) as { municipio: string; eur_m2: number }[];
  const fila = filas.find((f) => mismaZona(municipio, f.municipio));
  if (fila) return fila.eur_m2;
  const def = Object.entries(PRECIOS_DEFECTO).find(([m]) => mismaZona(municipio, m));
  return def?.[1] ?? null;
}

type LeadVal = {
  tipo: string; municipio: string; m2: number | null; habitaciones: number | null; banos: number | null; planta: string | null;
  ascensor: boolean | null; estado_vivienda: string | null; extras: string[] | null; valor_min: number | null; valor_max: number | null; valor_medio: number | null;
};

/** Borrador con todo lo que el CRM ya sabe de este propietario y su vivienda. */
export async function borradorDossier(
  db: SupabaseClient,
  contacto: { id: string; valor_estimado: number | null },
  agente: { nombre: string | null; tel: string | null },
): Promise<{ datos: DossierDatos; pisoId: string | null }> {
  const [leadsRes, relRes] = await Promise.all([
    db.from("leads").select("*").eq("contacto_id", contacto.id).order("created_at", { ascending: false }).limit(5),
    db.from("contacto_pisos").select("piso_id").eq("contacto_id", contacto.id).eq("relacion", "propietario").limit(1),
  ]);
  const leads = (leadsRes.data ?? []) as LeadVal[];
  const lead = leads.find((l) => l.m2 != null) ?? leads[0] ?? null;
  const pisoId = (relRes.data?.[0]?.piso_id as string | undefined) ?? null;
  const piso = pisoId ? ((await db.from("pisos").select("*").eq("id", pisoId).maybeSingle()).data as (PisoCruce & { planta: string | null }) | null) : null;

  const municipio = piso?.municipio ?? (lead && lead.municipio !== "Otro municipio" ? lead.municipio : null) ?? "Viladecans";
  const eurM2 = await eurM2Zona(db, municipio);
  const m2 = piso?.m2 ?? lead?.m2 ?? null;
  const extrasPiso = piso ? EXTRAS.filter(([k]) => k !== "ascensor" && piso[k]).map(([, l]) => l) : [];

  // Valoración: la del valorador online si la hizo; si no, la calculamos con el €/m² de la zona.
  let min = lead?.valor_min ?? null, max = lead?.valor_max ?? null, medio = lead?.valor_medio ?? null;
  if (medio == null && m2 && eurM2) {
    const v = valorar({
      tipo: lead?.tipo ?? "Piso", m2, habitaciones: piso?.habitaciones ?? lead?.habitaciones ?? 2, banos: piso?.banos ?? lead?.banos ?? 1,
      planta: lead?.planta ?? "1ª", ascensor: piso?.ascensor ?? lead?.ascensor ?? true, estado_vivienda: lead?.estado_vivienda ?? "Buen estado", extras: [],
    }, eurM2);
    ({ min, max, medio } = v);
  }
  if (medio == null && contacto.valor_estimado) medio = contacto.valor_estimado;

  const testigos = await testigosSugeridos(db, municipio, m2, pisoId);
  return {
    pisoId,
    datos: {
      direccion: piso ? [piso.barrio, piso.titulo].filter(Boolean).join(" · ") : null,
      municipio,
      tipo: piso?.tipo ?? lead?.tipo ?? "Piso",
      m2,
      habitaciones: piso?.habitaciones ?? lead?.habitaciones ?? null,
      banos: piso?.banos ?? lead?.banos ?? null,
      planta: piso?.planta ?? lead?.planta ?? null,
      ascensor: piso ? piso.ascensor : lead?.ascensor ?? null,
      estado: lead?.estado_vivienda ?? null,
      extras: piso ? extrasPiso : (lead?.extras ?? []),
      foto: piso?.fotos?.[0] ?? null,
      precio_min: min,
      precio_max: max,
      precio_salida: piso?.precio ?? medio,
      eur_m2_zona: eurM2,
      testigos,
      servicios: [...SERVICIOS_KEYS],
      honorarios: null,
      exclusiva_meses: null,
      agente_nombre: agente.nombre,
      agente_tel: agente.tel,
      nota: null,
      google: "4,7 en Google · 157 reseñas",
      experiencia: null,
    },
  };
}

/** Viviendas parecidas de la zona: anuncios del radar (portales) y nuestros propios pisos. */
export async function testigosSugeridos(db: SupabaseClient, municipio: string, m2: number | null, excluir: string | null): Promise<Testigo[]> {
  const cerca = (x: number | null) => !m2 || !x || (x >= m2 * 0.7 && x <= m2 * 1.3);
  const [radar, propios] = await Promise.all([
    db.from("radar_anuncios").select("titulo,municipio,precio,m2,habitaciones,portal").not("precio", "is", null).order("updated_at", { ascending: false }).limit(300),
    db.from("pisos").select("id,titulo,municipio,barrio,precio,m2,estado").in("estado", ["publicado", "reservado", "vendido"]).not("precio", "is", null).limit(300),
  ]);
  const out: Testigo[] = [];
  for (const p of (propios.data ?? []) as { id: string; titulo: string; municipio: string; barrio: string | null; precio: number; m2: number | null; estado: string }[]) {
    if (p.id === excluir || !mismaZona(municipio, p.municipio) || !cerca(p.m2)) continue;
    out.push({ texto: `${p.titulo}${p.barrio ? ` (${p.barrio})` : ""}`, m2: p.m2, precio: p.precio, situacion: p.estado === "vendido" ? "vendido" : "en venta" });
  }
  for (const r of (radar.data ?? []) as { titulo: string | null; municipio: string | null; precio: number; m2: number | null; habitaciones: number | null; portal: string }[]) {
    if (!r.municipio || !mismaZona(municipio, r.municipio) || !cerca(r.m2)) continue;
    out.push({ texto: (r.titulo ?? `${r.habitaciones ?? "?"} hab. en ${r.municipio}`).slice(0, 120), m2: r.m2, precio: r.precio, situacion: "en venta" });
  }
  return out.slice(0, MAX_TESTIGOS);
}

/** Compradores de nuestra base que buscan en la zona y cuántos encajan con esta vivienda y su precio. */
export async function compradoresZona(db: SupabaseClient, d: DossierDatos): Promise<{ zona: number; encajan: number }> {
  const compradores = await compradoresBuscando(db).catch(() => []);
  const zona = compradores.filter((c) => !c.busca_municipios.length || c.busca_municipios.some((z) => mismaZona(z, d.municipio))).length;
  const extras = new Set(d.extras.map((e) => e.toLowerCase()));
  const tiene = (label: string) => extras.has(label.toLowerCase());
  const piso = {
    id: "dossier", slug: "", ref: null, titulo: "", tipo: TIPO_PISO[d.tipo] ?? d.tipo, municipio: d.municipio, barrio: null,
    precio: d.precio_salida, m2: d.m2, habitaciones: d.habitaciones, banos: d.banos, fotos: [], estado: "publicado", publicado_at: null,
    ascensor: !!d.ascensor, terraza: tiene("Terraza"), balcon: tiene("Balcón"), parking: tiene("Parking"), trastero: tiene("Trastero"),
    piscina: tiene("Piscina"), aire: tiene("Aire acondicionado"), calefaccion: tiene("Calefacción"),
  } as PisoCruce;
  const encajan = compradores.filter((c) => encaje(piso, c).encaja).length;
  return { zona, encajan };
}
/** Tipos del valorador → tipos de la ficha de piso (para cruzar con lo que buscan los compradores). */
const TIPO_PISO: Record<string, string> = { "Casa o chalet": "Casa", "Ático o dúplex": "Ático", "Local u otro": "Local" };

/** Completa un JSON guardado con los campos que pueda no tener (versiones anteriores). */
export function normalizarDatos(raw: Partial<DossierDatos> | null | undefined, base: DossierDatos): DossierDatos {
  return { ...base, ...(raw ?? {}) } as DossierDatos;
}

export const eurosD = (n: number | null | undefined) =>
  n == null ? "" : new Intl.NumberFormat("es-ES", { useGrouping: "always", maximumFractionDigits: 0 } as Intl.NumberFormatOptions).format(n) + " €";
