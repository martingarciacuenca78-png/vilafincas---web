import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import MapaCiudad from "@/components/mapa/MapaCiudad";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { PRECIOS_DEFECTO } from "@/lib/valorador";

export const metadata: Metadata = {
  title: "¿Cuánto vale tu edificio? Mapa 3D de Viladecans y Gavà · Vilafincas",
  description: "Vuela sobre Viladecans y Gavà en 3D, toca tu edificio y descubre al momento cuánto puede valer tu piso. Gratis y sin registrarte.",
  alternates: { canonical: "/mapa" },
  openGraph: { title: "¿Cuánto vale tu edificio?", description: "Toca tu edificio en el mapa 3D de Viladecans y Gavà y mira cuánto puede valer tu piso.", images: ["/mapa/portada.jpg"] },
};

/** €/m² de referencia por municipio (los edita la agencia en /panel/valorador). */
async function precios(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("hours");
  cacheTag("precios");
  const out = { ...PRECIOS_DEFECTO };
  if (supabaseReady()) {
    const { data } = await supabaseAdmin().from("precios_zona").select("municipio,eur_m2");
    for (const p of data ?? []) out[p.municipio] = p.eur_m2;
  }
  return out;
}

export default async function Mapa() {
  return <MapaCiudad precios={await precios()} />;
}
