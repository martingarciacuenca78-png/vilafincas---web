"use client";

import { useCallback, useEffect, useState } from "react";
import s from "./Dossier.module.css";

/** Botones del dossier: imprimir o guardar en PDF y modo presentación a pantalla completa (tablet). */
export default function DossierBar({ enlace, telefonoPropietario, emailPropietario, nombre }: {
  enlace?: string | null; telefonoPropietario?: string | null; emailPropietario?: string | null; nombre?: string;
}) {
  const [show, setShow] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const el = () => document.getElementById("dossier");
  const salir = useCallback(() => {
    el()?.classList.remove(s.show);
    setShow(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);
  const presentar = () => {
    const d = el();
    if (!d) return;
    d.classList.add(s.show);
    d.scrollTop = 0;
    setShow(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  useEffect(() => {
    if (!show) return;
    const d = el();
    const paginas = () => Array.from(d?.querySelectorAll("section") ?? []);
    const actual = () => {
      const ps = paginas();
      const mid = window.innerHeight / 2;
      return Math.max(0, ps.findIndex((p) => p.getBoundingClientRect().bottom > mid));
    };
    const ir = (i: number) => paginas()[Math.max(0, Math.min(paginas().length - 1, i))]?.scrollIntoView({ behavior: "smooth", block: "center" });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") salir();
      else if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); ir(actual() + 1); }
      else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); ir(actual() - 1); }
    };
    const onFs = () => { if (!document.fullscreenElement) salir(); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFs); };
  }, [show, salir]);

  const copiar = async () => {
    if (!enlace) return;
    try { await navigator.clipboard.writeText(enlace); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch {}
  };
  const tel = (telefonoPropietario ?? "").replace(/[^\d]/g, "");
  const wa = enlace && tel
    ? `https://wa.me/${tel.length === 9 ? `34${tel}` : tel}?text=${encodeURIComponent(`Hola ${nombre ?? ""}, como le comenté, aquí tiene el plan de venta de su vivienda: ${enlace}`)}`
    : null;
  const mail = enlace && emailPropietario
    ? `mailto:${emailPropietario}?subject=${encodeURIComponent("Plan de venta de su vivienda · VILAFINCAS")}&body=${encodeURIComponent(`Hola ${nombre ?? ""},\n\nComo le comenté, aquí tiene el plan de venta de su vivienda:\n${enlace}\n\nUn saludo,\nVILAFINCAS`)}`
    : null;

  return (
    <>
      <div className="dossier-bar no-print">
        <button type="button" className="btn" onClick={presentar}>▶ Presentar</button>
        <button type="button" className="btn ghost" onClick={() => window.print()}>🖨️ Imprimir o guardar PDF</button>
        {enlace && <button type="button" className="btn ghost" onClick={copiar}>{copiado ? "Enlace copiado ✓" : "🔗 Copiar enlace"}</button>}
        {wa && <a className="btn ghost" href={wa} target="_blank" rel="noreferrer">💬 Enviar por WhatsApp</a>}
        {mail && <a className="btn ghost" href={mail}>✉️ Enviar por email</a>}
      </div>
      {show && <button type="button" className="dossier-salir no-print" onClick={salir}>✕ Salir</button>}
    </>
  );
}
