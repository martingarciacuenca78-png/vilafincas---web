"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

type Card = { slug: string; foto: string; titulo: string; precio: string; lugar: string; ejemplo?: boolean };

/** Pila de tarjetas de viviendas en 3D que sigue al ratón y flota suavemente. */
export default function HeroStack({ cards }: { cards: Card[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let mx = 0, my = 0, x = 0, y = 0, raf = 0;
    const onMove = (e: PointerEvent) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; };
    const tick = () => {
      x += (mx - x) * 0.06; y += (my - y) * 0.06;
      el.style.setProperty("--px", x.toFixed(3));
      el.style.setProperty("--py", y.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => { removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div ref={ref} className="hstack">
      {cards.slice(0, 3).map((c, i) => (
        <Link key={c.slug} href={`/pisos/${c.slug}`} className={`hcard h${i}`} tabIndex={i === 0 ? 0 : -1} aria-hidden={i > 0}>
          <Image src={c.foto} alt={i === 0 ? c.titulo : ""} fill sizes="(max-width: 900px) 70vw, 30vw" priority={i === 0} />
          <span className="hcard-info">
            {c.ejemplo && <em>Ejemplo</em>}
            <b>{c.precio}</b>
            <span>{c.lugar}</span>
          </span>
        </Link>
      ))}
      <span className="hchip c1">🔑 Visitas esta semana</span>
      <span className="hchip c2">✦ Nuevos cada semana</span>
    </div>
  );
}
