import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PisoCard from "@/components/PisoCard";
import SearchBar, { type Filtros } from "@/components/SearchBar";
import { type Piso } from "@/lib/pisos";
import { getPisosWeb } from "@/lib/pisos-data";

export const metadata: Metadata = {
  title: "Pisos en venta en Viladecans, Gavà, Castelldefels y Barcelona · VILAFINCAS",
  description: "Pisos, áticos y casas en venta en el Baix Llobregat y el área de Barcelona.",
};

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

function filtrar(pisos: Piso[], f: Filtros) {
  const hab = Number(f.hab) || 0, max = Number(f.max) || 0;
  const r = pisos.filter((p) =>
    (!f.municipio || p.municipio === f.municipio) && (!f.tipo || p.tipo === f.tipo) &&
    (!hab || (p.habitaciones ?? 0) >= hab) && (!max || (p.precio ?? Infinity) <= max));
  if (f.orden === "precio-asc") r.sort((a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity));
  if (f.orden === "precio-desc") r.sort((a, b) => (b.precio ?? 0) - (a.precio ?? 0));
  if (f.orden === "m2-desc") r.sort((a, b) => (b.m2 ?? 0) - (a.m2 ?? 0));
  return r;
}

async function Resultados({ searchParams }: { searchParams: PageProps<"/pisos">["searchParams"] }) {
  const sp = await searchParams;
  const f: Filtros = { municipio: one(sp.municipio), tipo: one(sp.tipo), hab: one(sp.hab), max: one(sp.max), orden: one(sp.orden) };
  const { pisos, ejemplos } = await getPisosWeb();
  const municipios = [...new Set(pisos.map((p) => p.municipio))].sort();
  const lista = filtrar(pisos, f);
  return (
    <>
      <div className="wrap list-search"><SearchBar municipios={municipios} f={f} full /></div>
      <section className="sec light list-sec">
        <div className="wrap">
          <p className="count">{lista.length === 1 ? "1 vivienda" : `${lista.length} viviendas`}{f.municipio ? ` en ${f.municipio}` : ""}</p>
          {ejemplos && <p className="ej-note">Estos pisos son <b>ejemplos</b> para mostrar cómo quedará la web. Se sustituirán por las viviendas reales de VILAFINCAS.</p>}
          {lista.length ? (
            <div className="pgrid">{lista.map((p, i) => <PisoCard key={p.id} p={p} priority={i < 3} />)}</div>
          ) : (
            <div className="empty">
              <h3>No hay viviendas con esos filtros ahora mismo.</h3>
              <p>Prueba a quitar algún filtro o cuéntanos qué buscas y te avisamos cuando entre algo.</p>
              <div className="ctas"><Link className="btn" href="/pisos">Ver todos</Link><Link className="btn ghost dark" href="/contacto">Avisadme</Link></div>
            </div>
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
          <p className="kicker">Comprar</p>
          <h1>Pisos <em>en venta</em></h1>
          <p className="lead">Viladecans, Gavà, Castelldefels, Sant Boi, L&apos;Hospitalet, Barcelona y alrededores.</p>
        </div>
      </header>
      <Suspense fallback={<div className="wrap list-search"><div className="search glass full skeleton" /></div>}>
        <Resultados searchParams={searchParams} />
      </Suspense>
    </>
  );
}
