import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { listUsuarios } from "@/lib/crm";
import PanelNav from "../../PanelNav";
import { ContactoForm } from "../../crm-ui";

export const metadata: Metadata = { title: "Nuevo contacto · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

export default async function NuevoContacto() {
  await requireSession();
  const usuarios = await listUsuarios(supabaseAdmin());
  return (
    <main className="panel">
      <PanelNav active="/panel/contactos" />
      <p><Link href="/panel/contactos" className="panel-link">← Contactos</Link></p>
      <h1>Nuevo contacto</h1>
      <p className="pf-help">Para apuntar a alguien que ha llamado, ha entrado en la oficina o te lo ha pasado un conocido.</p>
      <ContactoForm usuarios={usuarios} />
    </main>
  );
}
