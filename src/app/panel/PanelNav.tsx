import Link from "next/link";
import { logout } from "./actions";

const TABS = [
  { href: "/panel", label: "Propietarios" },
  { href: "/panel/mensajes", label: "Mensajes" },
  { href: "/panel/pisos", label: "Pisos" },
] as const;

export default function PanelNav({ active }: { active: (typeof TABS)[number]["href"] }) {
  return (
    <header className="panel-top">
      <div className="panel-brandrow">
        <Link href="/" className="brand">VILA<span>FINCAS</span></Link>
        <nav className="panel-main" aria-label="Secciones del panel">
          {TABS.map((t) => <Link key={t.href} href={t.href} className={t.href === active ? "on" : ""}>{t.label}</Link>)}
        </nav>
      </div>
      <form action={logout}><button className="panel-link">Salir</button></form>
    </header>
  );
}
