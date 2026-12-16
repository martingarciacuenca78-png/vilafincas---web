"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/Logo";

const LINKS = [
  { href: "/pisos", label: "Comprar" },
  { href: "/vender", label: "Vender" },
  { href: "/quienes-somos", label: "Quiénes somos" },
  { href: "/oficina", label: "Oficina 3D" },
  { href: "/noticias", label: "Noticias" },
  { href: "/contacto", label: "Contacto" },
];

/** Menú superior de la web pública: cristal oscuro al bajar, menú desplegable en móvil. */
export default function SiteNav() {
  const path = usePathname();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setSolid(scrollY > 40);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <nav className={`sitenav${solid || open ? " solid" : ""}${open ? " open" : ""}`} aria-label="Principal">
      <Link href="/" className="brand"><Logo /></Link>
      <button className="burger" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        <span className="sr">Menú</span><i /><i /><i />
      </button>
      <div className="navlinks" id="menu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined}>{l.label}</Link>
        ))}
        <Link href="/valorar" className="pill">¿Cuánto vale tu casa?</Link>
      </div>
    </nav>
  );
}
