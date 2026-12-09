"use client";

import { useEffect, useState } from "react";

// Pixel de Meta con consentimiento (RGPD): solo se carga si el visitante acepta.
// Se activa poniendo NEXT_PUBLIC_META_PIXEL_ID en Vercel. Sin ID no hace nada.
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const KEY = "vf-cookies";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global {
  interface Window { fbq?: Fbq; _fbq?: Fbq }
}

function loadPixel(id: string) {
  if (window.fbq) return;
  const n: Fbq = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue!.push(args);
  } as Fbq;
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  window.fbq = window._fbq = n;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  n("init", id);
  n("track", "PageView");
}

/** Llamar cuando un propietario envía el formulario. */
export function trackLead() {
  window.fbq?.("track", "Lead");
}

export default function MetaPixel() {
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    if (!PIXEL_ID) return;
    const v = localStorage.getItem(KEY);
    if (v === "si") loadPixel(PIXEL_ID);
    else if (!v) {
      const t = setTimeout(() => setAsk(true), 0);
      return () => clearTimeout(t);
    }
  }, []);

  if (!PIXEL_ID || !ask) return null;

  function answer(yes: boolean) {
    localStorage.setItem(KEY, yes ? "si" : "no");
    setAsk(false);
    if (yes && PIXEL_ID) loadPixel(PIXEL_ID);
  }

  return (
    <div className="cookies" role="dialog" aria-label="Cookies">
      <p>Usamos cookies de Meta para medir nuestros anuncios. ¿Las aceptas?</p>
      <div>
        <button type="button" className="cbtn ghost" onClick={() => answer(false)}>Rechazar</button>
        <button type="button" className="cbtn" onClick={() => answer(true)}>Aceptar</button>
      </div>
    </div>
  );
}
