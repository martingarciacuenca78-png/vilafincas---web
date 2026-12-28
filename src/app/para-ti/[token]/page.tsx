import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { leerBusqueda, resumenBusqueda } from "@/lib/busquedas";
import { emailClientes } from "@/lib/reservas";
import Seleccion from "./Seleccion";

export const metadata: Metadata = { title: "Tus pisos · Vilafincas", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const instant = false;

export default async function ParaTi({ params, searchParams }: PageProps<"/para-ti/[token]">) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!supabaseReady()) notFound();
  const x = await leerBusqueda(supabaseAdmin(), token);
  if (!x) notFound();
  const { b, lista } = x;
  const clave = typeof sp.k === "string" && sp.k === b.clave ? sp.k : null;
  return (
    <Seleccion token={token} nombre={b.nombre.split(" ")[0]} resumen={resumenBusqueda(b)} clave={clave}
      avisos={b.baja_at ? "baja" : b.confirmada_at ? "activos" : emailClientes() ? "pendientes" : "manual"}
      pisos={lista.map(({ piso: p, e, reaccion }) => ({
        id: p.id, slug: p.slug, titulo: p.titulo, lugar: p.barrio ? `${p.barrio}, ${p.municipio}` : p.municipio, precio: p.precio, m2: p.m2, habitaciones: p.habitaciones, banos: p.banos,
        fotos: p.fotos.slice(0, 5), motivos: e.motivos, fallos: e.fallos, reaccion,
      }))} />
  );
}
