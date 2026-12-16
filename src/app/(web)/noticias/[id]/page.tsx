import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import NoticiaCard from "@/components/NoticiaCard";
import VenderCTA from "@/components/VenderCTA";
import { NOTICIAS, fechaNoticia, getNoticia } from "@/lib/noticias";

export function generateStaticParams() {
  return NOTICIAS.map((n) => ({ id: n.id }));
}

export async function generateMetadata({ params }: PageProps<"/noticias/[id]">): Promise<Metadata> {
  const n = getNoticia((await params).id);
  if (!n) return { title: "Noticia no encontrada · Vilafincas" };
  return { title: `${n.titulo} · Noticias Vilafincas`, description: n.resumen, openGraph: { title: n.titulo, description: n.resumen, images: [n.foto.src] } };
}

async function Articulo({ params }: { params: PageProps<"/noticias/[id]">["params"] }) {
  const { id } = await params;
  const n = getNoticia(id);
  if (!n) notFound();
  const otras = NOTICIAS.filter((x) => x.id !== n.id).slice(0, 3);
  return (
    <>
      <article className="nart">
        <header className="nart-head">
          <div className="wrap narrow">
            <Link href="/noticias" className="nart-back">← Todas las noticias</Link>
            <div className="news-meta"><span className="news-cat">{n.categoria}</span><time dateTime={n.fecha}>{fechaNoticia(n.fecha)}</time></div>
            <h1>{n.titulo}</h1>
          </div>
        </header>
        <div className="wrap narrow">
          <figure className="nart-img">
            <Image src={n.foto.src} alt={n.foto.alt} fill priority sizes="(max-width: 900px) 92vw, 860px" />
          </figure>
          <p className="nart-lead">{n.resumen}</p>
          <h2 className="nart-h">Los datos clave</h2>
          <ul className="news-claves">{n.claves.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="news-ti"><b>Qué significa para ti:</b> {n.paraTi}</div>
          <p className="nart-src">Fuente: <a href={n.url} target="_blank" rel="noopener noreferrer">{n.fuente} ↗</a></p>
          <p className="news-nota">Resumen elaborado por Vilafincas a partir de la fuente enlazada. Es informativo: para tu caso concreto, <Link href="/contacto">pregúntanos</Link>.</p>
        </div>
      </article>

      <section className="sec light">
        <div className="wrap">
          <div className="sec-head"><h2>Más <em>noticias</em></h2><Link href="/noticias" className="btn ghost nart-all">Ver todas</Link></div>
          <div className="ngrid">{otras.map((o) => <NoticiaCard key={o.id} n={o} />)}</div>
        </div>
      </section>
    </>
  );
}

export default function NoticiaPage({ params }: PageProps<"/noticias/[id]">) {
  return (
    <>
      <Suspense fallback={<div className="nart-head" />}>
        <Articulo params={params} />
      </Suspense>
      <VenderCTA />
    </>
  );
}
