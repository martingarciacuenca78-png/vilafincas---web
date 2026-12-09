import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isLoggedIn } from "@/lib/admin";
import PanelNav from "../../PanelNav";
import PisoForm from "../PisoForm";

export const metadata: Metadata = { title: "Nuevo piso · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

export default async function NuevoPiso() {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  return (
    <main className="panel">
      <PanelNav active="/panel/pisos" />
      <p className="crumbs-p"><Link href="/panel/pisos">← Pisos</Link></p>
      <h1>Nuevo piso</h1>
      <p className="muted">Rellena los datos. Después podrás subir las fotos. Se queda en «Borrador» (no se ve en la web) hasta que lo pongas en «Publicado».</p>
      <PisoForm />
    </main>
  );
}
