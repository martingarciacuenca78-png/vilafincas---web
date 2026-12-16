import type { Metadata } from "next";
import { connection } from "next/server";
import Reveal from "@/components/Reveal";
import { RecomiendaForm } from "@/components/Referidos";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { basesListas, getAjustes, type Ajustes } from "@/lib/referidos";

export const metadata: Metadata = {
  title: "Recomiéndanos y llévate un regalo · Vilafincas",
  description: "¿Conoces a alguien que quiera vender su casa? Recomienda Vilafincas con tu enlace personal y llévate una recompensa si cerramos la operación.",
  alternates: { canonical: "/recomienda" },
};
export const instant = false;

const PASOS = [
  ["Pide tu enlace", "Es personal y siempre el mismo. Tarda 30 segundos."],
  ["Compártelo", "Por WhatsApp con familiares, vecinos o amigos que quieran vender o comprar."],
  ["Llévate tu recompensa", "Si llegan por tu enlace y cerramos su operación, te la damos como agradecimiento."],
];

/** Página pública del programa de referidos: cómo funciona, alta y bases. */
export default async function Recomienda() {
  await connection(); // la recompensa y las bases se leen en cada visita
  let a: Ajustes = { recompensa: null, bases: null, mensaje: null };
  if (supabaseReady()) {
    try {
      a = await getAjustes(supabaseAdmin());
    } catch (e) {
      console.error("[recomienda] ajustes", e);
    }
  }
  const premio = a.recompensa?.trim();
  return (
    <>
      <section className="valoracion contacto-sec">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap val-grid">
          <Reveal className="val-copy">
            <p className="kicker">Programa de recomendaciones</p>
            <h1 className="h2">¿Conoces a alguien que quiera <em>vender su casa</em>?</h1>
            <p>Recomiéndanos con tu enlace personal. {premio ? <>Si cerramos su operación, te llevas <b>{premio}</b>.</> : "Si cerramos su operación, te llevas una recompensa como agradecimiento."}</p>
            <ol className="ticks ref-pasos">
              {PASOS.map(([t, p]) => <li key={t}><b>{t}.</b> {p}</li>)}
            </ol>
          </Reveal>
          <Reveal className="ficha glass" delay={120}>
            <h3>Pide tu enlace personal</h3>
            <RecomiendaForm />
          </Reveal>
        </div>
      </section>
      <section className="sec light">
        <div className="wrap ref-bases">
          <h2>Condiciones del programa</h2>
          {basesListas(a.bases)
            ? a.bases!.split("\n").filter((l) => l.trim()).map((l, i) => <p key={i}>{l}</p>)
            : <p>Te explicamos las condiciones al darte de alta. Si tienes cualquier duda, llámanos o pásate por la oficina.</p>}
        </div>
      </section>
    </>
  );
}
