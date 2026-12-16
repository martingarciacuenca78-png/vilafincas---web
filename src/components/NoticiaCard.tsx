import Image from "next/image";
import Link from "next/link";
import type { Noticia } from "@/lib/noticias";

/** Tarjeta de noticia: foto y titular. Al hacer clic abre la noticia completa. */
export default function NoticiaCard({ n, priority }: { n: Noticia; priority?: boolean }) {
  return (
    <Link href={`/noticias/${n.id}`} className="ncard">
      <span className="ncard-img">
        <Image src={n.foto.src} alt={n.foto.alt} fill priority={priority} sizes="(max-width: 600px) 92vw, (max-width: 1100px) 46vw, 30vw" />
      </span>
      <h3 className="ncard-t">{n.titulo}</h3>
    </Link>
  );
}
