"use client";

import Image from "next/image";
import { useState } from "react";
import Icon from "./Icon";

export default function Staging() {
  const [split, setSplit] = useState(45);
  return (
    <section className="vf-staging wrap">
      <p className="vf-brow">Decoración virtual</p>
      <h2>Un salón, <em>dos posibilidades.</em></h2>
      <p className="muted">Desliza la línea para ver cómo cambia el espacio al amueblarlo. Simulación creada con IA.</p>
      <div className="vf-before">
        <Image src="/barrio/salon.webp" fill sizes="90vw" alt="Salón amueblado con balcón" />
        <Image src="/barrio/vacio.webp" fill sizes="90vw" alt="El mismo salón vacío"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
        {split > 20 && <span>Vacío</span>}
        {split < 75 && <span className="after">Amueblado</span>}
        <div className="vf-divider" style={{ left: split + "%" }}>
          <i><Icon name="arrow" size={17} /><Icon name="arrow" size={17} /></i>
        </div>
        <input type="range" min="0" max="100" value={split} aria-label="Comparar salón vacío y amueblado"
          aria-valuetext={`${split}% vacío y ${100 - split}% amueblado`} onChange={e => setSplit(Number(e.target.value))} />
      </div>
    </section>
  );
}
