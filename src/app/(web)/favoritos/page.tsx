import type { Metadata } from "next";
import { Suspense } from "react";
import { getPisosWeb } from "@/lib/pisos-data";
import { EXTRAS, lugarTxt, precioTxt } from "@/lib/pisos";
import Comparison from "./Comparison";

export const metadata: Metadata = {
  title: "Mis favoritos · Vilafincas",
  robots: { index: false },
};

export default async function FavoritosPage() {
  const { pisos } = await getPisosWeb();
  const homes = pisos.map(p => ({
    id: p.id, slug: p.slug, title: p.titulo, photo: p.fotos[0], location: lugarTxt(p),
    example: p.ejemplo, price: precioTxt(p), reserved: p.estado === "reservado",
    features: {
      "Precio por m²": p.precio && p.m2 ? Math.round(p.precio / p.m2).toLocaleString("es-ES") + " €/m²" : "—",
      Superficie: p.m2 ? p.m2 + " m²" : "—",
      Habitaciones: String(p.habitaciones ?? "—"),
      Baños: String(p.banos ?? "—"),
      Planta: p.planta || "—",
      "Certificado energético": p.cert_energetico || "—",
      ...Object.fromEntries(EXTRAS.map(([key, label]) => [label, p[key] ? "Sí" : "—"])),
    },
  }));
  return (
    <Suspense fallback={<div className="phead" />}>
      <Comparison homes={homes} />
    </Suspense>
  );
}
