import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";
import Icon from "@/components/Icon";
import Reveal from "@/components/Reveal";
import { SITE } from "@/lib/site";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contacto · VILAFINCAS, inmobiliaria en Viladecans",
  description: "Escríbenos para comprar o vender tu vivienda en Viladecans y el área de Barcelona.",
};

export default function Contacto() {
  const items = [
    SITE.direccion && { icon: "pin", k: "Oficina", v: SITE.direccion },
    SITE.telefono && { icon: "phone", k: "Teléfono", v: SITE.telefono, href: `tel:${SITE.telefono.replace(/\s/g, "")}` },
    SITE.whatsapp && { icon: "chat", k: "WhatsApp", v: "Escríbenos", href: `https://wa.me/${SITE.whatsapp}` },
    SITE.email && { icon: "mail", k: "Email", v: SITE.email, href: `mailto:${SITE.email}` },
    SITE.horario && { icon: "clock", k: "Horario", v: SITE.horario },
  ].filter(Boolean) as { icon: string; k: string; v: string; href?: string }[];
  return (
    <>
      <section className="valoracion contacto-sec">
        <div className="hero-glow" aria-hidden="true" />
        <div className="wrap val-grid">
          <Reveal className="val-copy">
            <p className="kicker">Contacto</p>
            <h1 className="h2">Hablemos de <em>tu casa</em>.</h1>
            <p>¿Buscas vivienda, quieres vender o tienes una duda? Escríbenos y te contestamos lo antes posible.</p>
            <ul className="cinfo">
              {items.map((it) => (
                <li key={it.k}>
                  <span className="ci-ic"><Icon name={it.icon} /></span>
                  <span><small>{it.k}</small>{it.href ? <a href={it.href}>{it.v}</a> : <b>{it.v}</b>}</span>
                </li>
              ))}
              {!items.length && <li><span className="ci-ic"><Icon name="pin" /></span><span><small>Oficina</small><b>{SITE.ciudad}</b></span></li>}
            </ul>
            <p className="sell-line">¿Quieres vender? <Link href="/vender">Pide tu valoración gratuita <Icon name="arrow" size={16} /></Link></p>
          </Reveal>
          <Reveal className="ficha glass" delay={120}>
            <h3>Envíanos un mensaje</h3>
            <ContactForm />
          </Reveal>
        </div>
      </section>
      <section className="sec light mapa-sec">
        <div className="wrap">
          <iframe className="bigmap" title="Mapa de Viladecans" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(SITE.direccion ?? "Viladecans, Barcelona")}&z=${SITE.direccion ? 16 : 14}&output=embed`} />
        </div>
      </section>
    </>
  );
}
