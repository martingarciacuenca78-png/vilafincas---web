import type { Metadata } from "next";
import Image from "next/image";
import Reveal from "@/components/Reveal";
import Valorador from "@/components/Valorador";
import { RecomendadoForm } from "@/components/Referidos";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { PHOTOS } from "@/lib/photos";
import { codigoValido, recomendadorPorCodigo } from "@/lib/referidos";

export const metadata: Metadata = {
  title: "Te han recomendado VILAFINCAS · Inmobiliaria en Viladecans",
  description: "Alguien de confianza te recomienda VILAFINCAS para vender o comprar tu vivienda. Calcula gratis cuánto vale tu casa.",
  robots: { index: false, follow: false },
};
export const instant = false;

/** Enlace personal de quien nos recomienda: valorador y «que me llamen», con la recomendación apuntada en el CRM. */
export default async function Recomendado({ params }: PageProps<"/r/[codigo]">) {
  const { codigo: raw } = await params;
  const codigo = codigoValido(raw);
  let quien: string | null = null;
  let valido: string | null = null;
  if (codigo && supabaseReady()) {
    try {
      const rec = await recomendadorPorCodigo(supabaseAdmin(), codigo);
      if (rec) {
        valido = rec.codigo;
        quien = rec.nombre.trim().split(/\s+/)[0] || null;
      }
    } catch (e) {
      console.error("[r] recomendador", e);
    }
  }
  return (
    <>
      <section className="valoracion valorar-hero">
        <Image src={PHOTOS.salon.src} alt="" fill sizes="100vw" className="bgimg" priority />
        <div className="shade" />
        <div className="wrap val-grid">
          <Reveal className="val-copy">
            <p className="kicker">{quien ? `🤝 ${quien} te recomienda VILAFINCAS` : "🤝 Te han recomendado VILAFINCAS"}</p>
            <h1>Vende tu casa con quien <em>ya ha confiado</em> en nosotros.</h1>
            <p>Somos una inmobiliaria de Viladecans y trabajamos en toda el área de Barcelona. Descubre en un minuto cuánto vale tu vivienda, gratis y sin compromiso.</p>
            <ul className="ticks">
              <li><b>Valoración gratis.</b> Precio orientativo al momento y, si quieres, afinado con una visita.</li>
              <li><b>Trato cercano.</b> Una persona de la agencia te acompaña de principio a fin.</li>
              <li><b>Sin compromiso.</b> Tú decides si seguimos adelante.</li>
            </ul>
          </Reveal>
          <Reveal className="ficha glass" delay={120}>
            <h3>¿Cuánto vale tu casa?</h3>
            <Valorador referido={valido ?? undefined} />
          </Reveal>
        </div>
      </section>
      <section className="valoracion contacto-sec">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap val-grid">
          <Reveal className="val-copy">
            <p className="kicker">¿Prefieres hablar con una persona?</p>
            <h2 className="h2">Déjanos tu teléfono y <em>te llamamos</em>.</h2>
            <p>También si lo que buscas es comprar. Te contestamos en menos de 24 horas.</p>
          </Reveal>
          <Reveal className="ficha glass" delay={120}>
            <h3>Que me llamen</h3>
            <RecomendadoForm codigo={valido} quien={quien} />
          </Reveal>
        </div>
      </section>
    </>
  );
}
