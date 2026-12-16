import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isLoggedIn, supabaseAdmin } from "@/lib/admin";
import { ESTADO_PISO_LABEL, PISO_COLS_BASE, precioTxt, type Piso } from "@/lib/pisos";
import PanelNav from "../PanelNav";

export const metadata: Metadata = { title: "Pisos · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

export default async function PanelPisos() {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const { data, error } = await supabaseAdmin().from("pisos").select(PISO_COLS_BASE).order("created_at", { ascending: false }).limit(500);
  const pisos = (data ?? []) as Piso[];
  return (
    <main className="panel">
      <PanelNav active="/panel/pisos" />
      <div className="pp-head">
        <h1>Pisos <small>{pisos.length}</small></h1>
        <Link href="/panel/pisos/nuevo" className="btn">+ Nuevo piso</Link>
      </div>
      {error && <p className="panel-error">No se han podido cargar los pisos ({error.code}). Si es la primera vez, ejecuta el SQL <b>0004_pisos_mensajes.sql</b> en Supabase.</p>}
      {!error && pisos.length === 0 && <p className="panel-empty">Aún no hay pisos. Mientras tanto la web muestra pisos de ejemplo. En cuanto publiques el primero, los ejemplos desaparecen.</p>}
      <ul className="pp-list">
        {pisos.map((p) => (
          <li key={p.id} className={`pp-item st-${p.estado}`}>
            <Link href={`/panel/pisos/${p.id}`} className="pp-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del panel */}
              {p.fotos[0] ? <img src={p.fotos[0]} alt="" loading="lazy" /> : <span>Sin fotos</span>}
            </Link>
            <div className="pp-info">
              <Link href={`/panel/pisos/${p.id}`}><h2>{p.titulo}</h2></Link>
              <p className="pl-meta">{p.tipo} · {p.municipio}{p.barrio ? ` (${p.barrio})` : ""} · {precioTxt(p)} · {p.fotos.length} fotos</p>
              <p className="pp-tags"><span className={`pp-st ${p.estado}`}>{ESTADO_PISO_LABEL[p.estado]}</span>{p.destacado && <span className="pp-st star">★ Destacado</span>}</p>
            </div>
            <div className="pp-links">
              <Link href={`/panel/pisos/${p.id}`} className="btn">Editar</Link>
              {(p.estado === "publicado" || p.estado === "reservado") && <a href={`/pisos/${p.slug}`} target="_blank" rel="noreferrer" className="panel-link">Ver en la web</a>}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
