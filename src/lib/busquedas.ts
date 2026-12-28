import type { SupabaseClient } from "@supabase/supabase-js";
import { encaje, type Busqueda, type Encaje, type PisoCruce } from "./cruce";
import { pisosEnVenta } from "./cruce-data";

/** Lo que un comprador pidió en /busco (tabla busquedas). */
export type FilaBusqueda = {
  id: string; created_at: string; token: string; clave: string; contacto_id: string; nombre: string; email: string;
  municipios: string[]; tipos: string[]; precio_max: number | null; habitaciones: number | null; m2: number | null; extras: string[];
  confirmada_at: string | null; baja_at: string | null; ultimo_envio_at: string | null;
};
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const aBusqueda = (b: FilaBusqueda): Busqueda => ({
  busca_activa: !b.baja_at, busca_municipios: b.municipios, busca_tipos: b.tipos, busca_precio_min: null, busca_precio_max: b.precio_max,
  busca_habitaciones: b.habitaciones, busca_m2: b.m2, busca_extras: b.extras, busca_notas: null,
});

export type Reaccion = { piso_id: string; enviado_at: string | null; reaccion: "gusta" | "no" | null };
export type Candidato = { piso: PisoCruce; e: Encaje; reaccion: Reaccion["reaccion"]; enviado: boolean };

/** Pisos en venta que encajan con la búsqueda, del mejor al peor. */
export function candidatos(b: FilaBusqueda, pisos: PisoCruce[], rel: Reaccion[]): Candidato[] {
  const r = new Map(rel.map((x) => [x.piso_id, x]));
  return pisos.map((piso) => ({ piso, e: encaje(piso, aBusqueda(b)), reaccion: r.get(piso.id)?.reaccion ?? null, enviado: !!r.get(piso.id)?.enviado_at }))
    .filter((c) => c.e.encaja).sort((a, z) => z.e.puntos - a.e.puntos);
}

export async function leerBusqueda(db: SupabaseClient, token: string) {
  if (!UUID.test(token)) return null;
  const { data } = await db.from("busquedas").select("*").eq("token", token).maybeSingle();
  if (!data) return null;
  const b = data as FilaBusqueda;
  const [pisos, { data: rel }] = await Promise.all([pisosEnVenta(db), db.from("busqueda_pisos").select("piso_id,enviado_at,reaccion").eq("busqueda_id", b.id)]);
  return { b, lista: candidatos(b, pisos, (rel ?? []) as Reaccion[]) };
}

export function resumenBusqueda(b: Pick<FilaBusqueda, "municipios" | "tipos" | "precio_max" | "habitaciones">): string {
  return [
    b.tipos.length ? b.tipos.join(" o ") : "Vivienda", b.municipios.length ? `en ${b.municipios.join(", ")}` : null,
    b.habitaciones ? `${b.habitaciones} o más habitaciones` : null, b.precio_max ? `hasta ${b.precio_max.toLocaleString("es-ES")} €` : null,
  ].filter(Boolean).join(" · ");
}
