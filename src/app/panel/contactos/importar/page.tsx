import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/lib/admin";
import PanelNav from "../../PanelNav";
import { ImportarForm } from "../../extras-ui";

export const metadata: Metadata = { title: "Importar contactos · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

export default async function Importar() {
  await requireSession();
  return (
    <main className="panel">
      <PanelNav active="/panel/contactos" />
      <p><Link href="/panel/contactos" className="panel-link">← Contactos</Link></p>
      <h1>Importar contactos</h1>
      <p className="pf-help">Sube un CSV (en Excel: Archivo → Guardar como → CSV). La primera fila debe tener los títulos. Columnas que se reconocen: <b>nombre</b>, <b>telefono</b>, <b>email</b>, tipo (propietario/comprador/inversor…), etiquetas, notas. Los que ya existan (mismo teléfono o email) se saltan.</p>
      <ImportarForm />
    </main>
  );
}
