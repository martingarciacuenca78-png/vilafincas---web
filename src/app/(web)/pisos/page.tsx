import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PisoCard from "@/components/PisoCard";
import SearchBar, { type Filtros } from "@/components/SearchBar";
import ContactForm from "@/components/ContactForm";
import { ZONAS_SEO } from "@/lib/zonas-seo";
import { EXTRAS, TIPOS_PISO, type Piso } from "@/lib/pisos";
import { getPisosWeb } from "@/lib/pisos-data";

export const metadata: Metadata = {
  title: "Pisos en venta en Viladecans, Gavà, Castelldefels y Barcelona · Vilafincas",
  description: "Pisos, áticos y casas en venta en el Baix Llobregat y el área de Barcelona.",
};

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

function filtrar(pisos: Piso[], f: Filtros) {
  const hab = Number(f.hab) || 0, max = Number(f.max) || 0;
  const extra = EXTRAS.find(([key]) => key === f.extra)?.[0];
  const r = pisos.filter((p) =>
    (!extra || p[extra]) && (!f.municipio || p.municipio === f.municipio) && (!f.tipo || p.tipo === f.tipo) &&
    (!hab || (p.habitaciones ?? 0) >= hab) && (!max || (p.precio ?? Infinity) <= max));
  if (f.orden === "precio-asc") r.sort((a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity));
  if (f.orden === "precio-desc") r.sort((a, b) => (b.precio ?? 0) - (a.precio ?? 0));
  if (f.orden === "m2-desc") r.sort((a, b) => (b.m2 ?? 0) - (a.m2 ?? 0));
  return r;
}

async function Resultados({ searchParams }: { searchParams: PageProps<"/pisos">["searchParams"] }) {
  const sp = await searchParams;
  const f: Filtros = { municipio: one(sp.municipio), tipo: one(sp.tipo), hab: one(sp.hab), max: one(sp.max), orden: one(sp.orden), extra: one(sp.extra) };
  const { pisos, ejemplos } = await getPisosWeb();
  const municipios = [...new Set([...ZONAS_SEO.map(z => z.nombre), ...pisos.map(p => p.municipio)])].sort();
  const extraLabel = EXTRAS.find(([key]) => key === f.extra)?.[1];
  const preferences = [
    TIPOS_PISO.find(t => t === f.tipo)?.toLowerCase() || "vivienda",
    f.municipio && municipios.includes(f.municipio) && "en " + f.municipio,
    Number(f.hab) > 0 && "con al menos " + Number(f.hab) + " hab.",
    extraLabel && "con " + extraLabel.toLowerCase(),
    Number(f.max) > 0 && "hasta " + Number(f.max).toLocaleString("es-ES") + " €",
  ].filter(Boolean).join(" ");

  const lista = filtrar(pisos, f);
  return (
    <>
      <div className="wrap list-search"><SearchBar municipios={municipios} f={f} full /></div>
      <section className="sec light list-sec">
        <div className="wrap">
          <div className="vf-result-head">
            <p className="count">{ejemplos ? "Catálogo de ejemplo" : lista.length === 1 ? "1 vivienda" : lista.length + " viviendas"}{f.municipio ? " en " + f.municipio : ""}</p>
            <Link href="/favoritos">Favoritos y comparador</Link>
          </div>
          {ejemplos && lista.length > 0 && (
            <p className="ej-note">Estas viviendas son ilustrativas y no están en venta. <a href="#avisos">Pide que te avisemos de nuevas ofertas.</a></p>
          )}
          {lista.length ? (
            <div className="pgrid">{lista.map((p, i) => <PisoCard key={p.id} p={p} priority={i < 3} />)}</div>
          ) : (
            <div className="empty">
              <h3>{pisos.length ? "No hay viviendas disponibles con esos filtros." : "Dinos qué piso buscas en la zona."}</h3>
              {pisos.length ? <Link className="more" href="/pisos">Quitar filtros</Link> : <p>En este momento no hay anuncios publicados. Podemos avisarte cuando entre un piso que encaje contigo.</p>}
            </div>
          )}
          {(!lista.length || ejemplos) && (
            <section className="vf-alert" id="avisos">
              <h3>Avísame cuando haya una vivienda así</h3>
              <ContactForm key={preferences} inicial={`Hola, busco ${preferences}. ¿Podéis avisarme cuando tengáis opciones?`} />
            </section>
          )}
        </div>
      </section>
    </>
  );
}

export default function PisosPage({ searchParams }: PageProps<"/pisos">) {
  return (
    <>
      <header className="phead">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap">
          <p className="vf-brow">Comprar</p>
          <h1>Encuentra <em>tu hogar.</em></h1>
          <p className="lead">Viladecans, Gavà, Castelldefels, Sant Boi, L&apos;Hospitalet, Barcelona y alrededores.</p>
        </div>
      </header>
      <Suspense fallback={<div className="wrap list-search"><div className="search glass full skeleton" /></div>}>
        <Resultados searchParams={searchParams} />
      </Suspense>
    </>
  );
}
