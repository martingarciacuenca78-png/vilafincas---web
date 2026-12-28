import type { Metadata } from "next";
import Buscador from "./Buscador";

export const metadata: Metadata = {
  title: "Dinos qué piso buscas y te avisamos · Vilafincas",
  description: "Cuéntanos dónde, cuánto y cómo. Te enseñamos al momento los pisos que encajan y te escribimos cuando entre uno nuevo.",
  alternates: { canonical: "/busco" },
};

export default function Busco() {
  return <Buscador />;
}
