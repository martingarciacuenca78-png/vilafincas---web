"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/lib/site";
import Logo from "./Logo";
import Icon from "./Icon";
import { FavoritesLink } from "./Favorites";

const LINKS = [
  { href: "/pisos", label: "Comprar" },
  { href: "/vender", label: "Vender" },
  { href: "/mapa", label: "Mapa 3D" },
  { href: "/quienes-somos", label: "Quiénes somos" },
  { href: "/oficina", label: "Oficina" },
  { href: "/noticias", label: "Noticias" },
  { href: "/contacto", label: "Contacto" },
];

export default function SiteNav() {
  const path = usePathname();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setSolid(scrollY > 40);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
    <div className="vf-utility">
      <Link href="/oficina">
        <Icon name="pin" size={15} />
        <span className="vf-address">{SITE.direccion}</span><span className="vf-local">Oficina en Viladecans</span>
      </Link>
      <Link className="vf-book" href="/oficina#cita"><Icon name="calendar" size={15} /> Pedir cita</Link>
      {SITE.telefono && <a className="vf-call" href={`tel:+34${SITE.telefono.replace(/\s/g, "")}`}><Icon name="phone" size={15} />{SITE.telefono}</a>}
    </div>
    <nav className={`sitenav${solid || open ? " solid" : ""}${open ? " open" : ""}`} aria-label="Principal"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={e => {
        if (open && e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
      onClick={e => { if ((e.target as Element).closest("a")) setOpen(false); }}>
      <Link href="/" className="brand"><Logo /></Link>
      <button ref={trigger} className="burger" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        <span className="sr">Menú</span><i /><i /><i />
      </button>
      <div className="navlinks" id="menu">
        {LINKS.map(l => (
          <Link key={l.href} href={l.href} aria-current={(path === l.href || path.startsWith(l.href + "/") || (l.href === "/vender" && path.startsWith("/vender-piso/"))) ? "page" : undefined}>{l.label}</Link>
        ))}
        <a href="#asistente" className="vf-mobile-chat">Hablar con el asistente</a>
      </div>
      <div className="vf-nav-actions">
        <FavoritesLink />
        <Link href="/valorar" className="vf-price" aria-label="Valorar mi casa"><span>Valorar<span className="vf-long"> mi casa</span></span></Link>
      </div>
    </nav>
    </>
  );
}
