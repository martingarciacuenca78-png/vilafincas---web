"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import Tilt from "./Tilt";

/** Galería de la ficha: foto grande con relieve, miniaturas y visor a pantalla completa. */
export default function PisoGallery({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const n = fotos.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, go]);
  if (!n) return <div className="gal-main nophoto">Fotos próximamente</div>;
  return (
    <div className="gal">
      <Tilt className="gal-main">
        <button className="gal-open" onClick={() => setOpen(true)} aria-label="Ver fotos a pantalla completa">
          {fotos.map((f, k) => (
            <Image key={f} src={f} alt={`${titulo}, foto ${k + 1}`} fill priority={k === 0} sizes="(max-width: 900px) 100vw, 66vw" className={k === i ? "on" : ""} />
          ))}
        </button>
        {n > 1 && <>
          <button className="gal-arrow l" onClick={() => go(-1)} aria-label="Foto anterior">‹</button>
          <button className="gal-arrow r" onClick={() => go(1)} aria-label="Foto siguiente">›</button>
        </>}
        <span className="gal-count">{i + 1} / {n}</span>
        <span className="glare" aria-hidden="true" />
      </Tilt>
      {n > 1 && (
        <div className="gal-thumbs">
          {fotos.map((f, k) => (
            <button key={f} onClick={() => setI(k)} aria-label={`Ver foto ${k + 1}`} aria-current={k === i}>
              <Image src={f} alt="" fill sizes="140px" />
            </button>
          ))}
        </div>
      )}
      {open && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Fotos" onClick={() => setOpen(false)}>
          <div className="lb-img" onClick={(e) => e.stopPropagation()}>
            <Image src={fotos[i]} alt={`${titulo}, foto ${i + 1}`} fill sizes="100vw" />
          </div>
          <button className="lb-close" onClick={() => setOpen(false)} aria-label="Cerrar">×</button>
          {n > 1 && <>
            <button className="gal-arrow l" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Foto anterior">‹</button>
            <button className="gal-arrow r" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Foto siguiente">›</button>
          </>}
          <span className="gal-count">{i + 1} / {n}</span>
        </div>
      )}
    </div>
  );
}
