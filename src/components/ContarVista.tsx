"use client";

import { useEffect } from "react";

/** Suma una visita al anuncio (una vez por piso y sesión del navegador). */
export default function ContarVista({ id }: { id: string }) {
  useEffect(() => {
    const k = `vf-vista-${id}`;
    try {
      if (navigator.webdriver || sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {}
    fetch("/api/vista", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
