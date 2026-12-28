import Link from "next/link";
import { getSession } from "@/lib/admin";
import { logout } from "./actions";
import Logo from "@/components/Logo";

const TABS = [
  { href: "/panel/hoy", label: "Hoy" },
  { href: "/panel/piloto", label: "Piloto" },
  { href: "/panel/agenda", label: "Agenda" },
  { href: "/panel/embudo", label: "Embudo" },
  { href: "/panel/contactos", label: "Contactos" },
  { href: "/panel", label: "Propietarios" },
  { href: "/panel/mensajes", label: "Mensajes" },
  { href: "/panel/pisos", label: "Pisos" },
  { href: "/panel/operaciones", label: "Operaciones" },
  { href: "/panel/plantillas", label: "Plantillas" },
  { href: "/panel/referidos", label: "Referidos" },
  { href: "/panel/radar", label: "Radar" },
  { href: "/panel/valorador", label: "Valorador" },
  { href: "/panel/metricas", label: "Métricas" },
  { href: "/panel/equipo", label: "Equipo" },
] as const;

export default async function PanelNav({ active }: { active: (typeof TABS)[number]["href"] }) {
  const ses = await getSession();
  return (
    <header className="panel-top">
      <div className="panel-brandrow">
        <Link href="/panel/hoy" className="brand"><Logo /></Link>
        <nav className="panel-main" aria-label="Secciones del panel">
          {TABS.map((t) => <Link key={t.href} href={t.href} className={t.href === active ? "on" : ""}>{t.label}</Link>)}
        </nav>
      </div>
      <form action={logout} className="panel-user">
        {ses && <span>👤 {ses.nombre}</span>}
        <button className="panel-link">Salir</button>
      </form>
    </header>
  );
}
