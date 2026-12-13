import type { SupabaseClient } from "@supabase/supabase-js";
import { BUSCA_COLS, PISO_CRUCE_COLS, busquedaUtil, encaje, type Busqueda, type Encaje, type PisoCruce } from "./cruce";

export type Comprador = { id: string; nombre: string; telefono: string | null; etapa: string; asignado_a: string | null } & Busqueda;

export async function pisosEnVenta(db: SupabaseClient): Promise<PisoCruce[]> {
  const { data } = await db.from("pisos").select(PISO_CRUCE_COLS).eq("estado", "publicado").order("publicado_at", { ascending: false }).limit(500);
  return (data ?? []) as PisoCruce[];
}

export async function compradoresBuscando(db: SupabaseClient): Promise<Comprador[]> {
  const { data } = await db.from("contactos").select(`id,nombre,telefono,etapa,asignado_a,${BUSCA_COLS}`)
    .eq("busca_activa", true).neq("tipo", "propietario").not("etapa", "in", "(cerrado,perdido)").limit(2000);
  return ((data ?? []) as Comprador[]).filter(busquedaUtil);
}

/** Pares comprador–piso que encajan, sin los que ya tienen relación (enviado, visitado, descartado…). */
export async function cruces(db: SupabaseClient, opts: { pisos?: PisoCruce[]; compradores?: Comprador[] } = {}) {
  const [pisos, compradores, { data: rel }] = await Promise.all([
    opts.pisos ?? pisosEnVenta(db), opts.compradores ?? compradoresBuscando(db),
    db.from("contacto_pisos").select("contacto_id,piso_id").limit(10000),
  ]);
  const ya = new Set((rel ?? []).map((r) => `${r.contacto_id}|${r.piso_id}`));
  const out: { comprador: Comprador; piso: PisoCruce; e: Encaje }[] = [];
  for (const c of compradores) for (const p of pisos) {
    if (ya.has(`${c.id}|${p.id}`)) continue;
    const e = encaje(p, c);
    if (e.encaja) out.push({ comprador: c, piso: p, e });
  }
  return out.sort((a, b) => b.e.puntos - a.e.puntos);
}
