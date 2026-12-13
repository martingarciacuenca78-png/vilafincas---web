"use client";

import Image from "next/image";
import { useState } from "react";
import Icon from "./Icon";
import type { Tour } from "@/lib/tour";

/** Visor del tour 3D: se carga al pulsar (los tours pesan mucho), con pantalla completa. */
export default function TourViewer({ tour, poster, titulo, ejemplo = false }: { tour: Tour; poster?: string | null; titulo: string; ejemplo?: boolean }) {
  const [on, setOn] = useState(false);
  return (
    <div className={`tour${on ? " on" : ""}`}>
      {on ? (
        <iframe
          src={tour.src}
          title={`Tour 3D · ${titulo}`}
          allow="fullscreen; xr-spatial-tracking; gyroscope; accelerometer; vr"
          allowFullScreen
        />
      ) : (
        <button type="button" className="tour-start" onClick={() => setOn(true)} aria-label={`Iniciar el tour 3D de ${titulo}`}>
          {poster && <Image src={poster} alt="" fill sizes="(max-width: 900px) 100vw, 60vw" />}
          <span className="tour-shade" aria-hidden="true" />
          <span className="tour-cta">
            <span className="tour-ic"><Icon name="cube" size={30} /></span>
            <b>Iniciar tour 3D</b>
            <small>Recorre {ejemplo ? "el espacio" : "cada estancia"} como si estuvieras allí</small>
          </span>
          {ejemplo && <span className="badge ej tour-badge">Ejemplo</span>}
        </button>
      )}
    </div>
  );
}
