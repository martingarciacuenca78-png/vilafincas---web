"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { PHOTOS } from "@/lib/photos";

/** Foto real de la portada, enmarcada, con un ligero movimiento de profundidad. */
export default function HeroPhoto() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let mx = 0, my = 0, x = 0, y = 0, raf = 0;
    const onMove = (e: PointerEvent) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; };
    const tick = () => {
      x += (mx - x) * 0.06; y += (my - y) * 0.06;
      const s = Math.min(scrollY, innerHeight);
      el.style.transform = `translate3d(${(-x * 14).toFixed(2)}px, ${(-y * 10 - s * 0.06).toFixed(2)}px, 0) scale(1.1)`;
      raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => { removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className="herophoto">
      <div ref={ref} className="herophoto-in">
        <Image src={PHOTOS.hero.src} alt={PHOTOS.hero.alt} fill priority sizes="(max-width: 900px) 90vw, 40vw" />
      </div>
    </div>
  );
}
