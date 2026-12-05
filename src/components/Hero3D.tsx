"use client";

import dynamic from "next/dynamic";

// Three.js solo en el navegador; mientras carga se ve el degradado del cielo.
const VillaScene = dynamic(() => import("./VillaScene"), { ssr: false, loading: () => null });

export default function Hero3D() {
  return (
    <div className="hero3d" aria-hidden="true">
      <VillaScene />
    </div>
  );
}
