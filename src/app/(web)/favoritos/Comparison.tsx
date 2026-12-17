"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SaveHome, useFavorites } from "@/components/Favorites";
import VisitNotes from "./VisitNotes";
import Logo from "@/components/Logo";
import { SITE } from "@/lib/site";
import Icon from "@/components/Icon";
import s from "./Comparison.module.css";

type Home = {
  id: string; slug: string; title: string; photo?: string; location: string;
  price: string; reserved: boolean; example?: boolean; features: Record<string, string>;
};

export default function Comparison({ homes }: { homes: Home[] }) {
  const { ids, ready } = useFavorites();
  const params = useSearchParams();
  const shared = params.getAll("piso").slice(0, 6);
  const [differences, setDifferences] = useState(false);
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState<{ selection: string; href: string }>();
  const wanted = shared.length ? [...new Set(shared)] : ids;
  const byId = new Map(homes.map(p => [p.id, p]));
  const list = wanted.map(id => byId.get(id)).filter((p): p is Home => !!p);
  const rows = Object.keys(list[0]?.features ?? {}).filter(key => {
    const values = list.map(p => p.features[key]);
    if (differences && list.length > 1) return new Set(values).size > 1;
    return values.some(value => value !== "—");
  });
  const selection = list.map(p => p.id).join(",");

  async function share() {
    const url = new URL("/favoritos", location.origin);
    for (const p of list) url.searchParams.append("piso", p.id);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(selection);
    } catch {
      setManual({ selection, href: url.href });
    }
  }

  return (
    <>
      <header className="phead">
        <div className="hero-glow" />
        <div className="wrap">
          <p className="vf-brow">Comparador de viviendas</p>
          <h1>{shared.length ? "Selección compartida" : "Mis favoritos"}</h1>
          {shared.length > 0 && <Link href="/favoritos">Ver mis favoritos</Link>}
        </div>
      </header>
      <section className={`wrap ${s.compare}`}>
        {!ready && !shared.length ? <p role="status">Cargando favoritos…</p> : !list.length ? (
          <div className="empty">
            <Icon name="heart" size={40} />
            <h2>{wanted.length ? "Viviendas fuera de catálogo" : "Guarda las que te gusten"}</h2>
            <p>{wanted.length ? "Las viviendas de esta selección ya no están publicadas." : "Pulsa el corazón de cada anuncio para comparar precios, metros y equipamiento aquí."}</p>
            <Link href="/pisos" className="btn">Ver viviendas</Link>
          </div>
        ) : <>
          <div className={s.paper}><Logo /><span>Comparativa de viviendas · {SITE.telefono}</span></div>
          <div className={s.toolbar}>
            {list.length > 1 && <label><input type="checkbox" checked={differences} onChange={e => setDifferences(e.target.checked)} /> Solo diferencias</label>}
            <Link href="/pisos">Ver más viviendas</Link>
            <button type="button" className={s.print} onClick={() => window.print()}>Imprimir o guardar PDF</button>
            {list.length <= 6 && <button className="btn" onClick={share}>{copied === selection ? "Enlace copiado" : "Copiar enlace"}</button>}
          </div>
          {manual?.selection === selection && <input className={s.url} aria-label="Enlace para compartir" readOnly value={manual.href} onFocus={e => e.target.select()} />}
          {list.length < wanted.length && <p>Algunas viviendas ya no están publicadas.</p>}
          {list[0].example && <p className="ej-note">Comparación de ejemplo. Estas viviendas no están en venta.</p>}
          <div className={s.scroll} tabIndex={0} role="region" aria-label="Comparar viviendas">
            <table>
              <thead>
                <tr>
                  {list.map(p => (
                    <th scope="col" key={p.id}>
                      <div className={s.photo}>
                        {p.photo && <Image src={p.photo} alt="" fill sizes="340px" />}
                        <SaveHome id={p.id} title={p.title} compact />
                      </div>
                      <Link href={`/pisos/${p.slug}`}>{p.title}</Link>
                      <small>{p.location}</small>
                      <strong>{p.price}</strong>
                      {p.reserved && <small>Reservado</small>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(key => <tr key={key}>
                  {list.map(p => <td key={p.id}><small>{key}</small>{p.features[key]}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
          {!rows.length && <p>Estas viviendas coinciden en las características indicadas.</p>}
          {!shared.length && ready && (
            <section className={s.notes}>
              <h2>Mis visitas</h2>
              <p>Prepara tus preguntas y toma notas durante la visita. Se guardan en este navegador y quedan fuera del enlace compartido y del PDF.</p>
              {list.map(p => <VisitNotes key={p.id} id={p.id} title={p.title} town={p.location} />)}
            </section>
          )}
          <div className={s.printList}>
            {list.map(p => (
              <article key={p.id}>
                {p.photo && <Image src={p.photo} alt="" width={210} height={138} loading="eager" />}
                <div>
                  <h3>{p.title}</h3>
                  <p>{p.location} · <strong>{p.price}</strong> {p.reserved && "· Reservado"}</p>
                  <p>{rows.map(key => key + " · " + p.features[key]).join(" / ")}</p>
                </div>
              </article>
            ))}
          </div>
        </>}
      </section>
    </>
  );
}
