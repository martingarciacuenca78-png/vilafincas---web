import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { DOSSIER_COLS, compradoresZona, tokenValido, type Dossier as DossierRow, type DossierDatos } from "@/lib/dossier";
import Dossier from "@/components/Dossier";
import DossierBar from "@/components/DossierBar";
import DossierVisto from "@/components/DossierVisto";

export const metadata: Metadata = { title: "Plan de venta de su vivienda · Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

/** Enlace privado que recibe el propietario: el mismo dossier, para verlo, imprimirlo o guardarlo en PDF. */
export default async function DossierPropietario({ params }: PageProps<"/dossier/[token]">) {
  const { token } = await params;
  if (!tokenValido(token) || !supabaseReady()) notFound();
  const db = supabaseAdmin();
  const { data } = await db.from("dossiers").select(DOSSIER_COLS).eq("token", token).maybeSingle();
  if (!data) notFound();
  const row = data as DossierRow;
  const { data: c } = await db.from("contactos").select("nombre").eq("id", row.contacto_id).maybeSingle();
  const d = row.datos as DossierDatos;
  const compradores = await compradoresZona(db, d);
  return (
    <main className="dossier-wrap">
      <DossierBar />
      <div id="dossier">
        <Dossier d={d} propietario={c?.nombre ?? ""} compradores={compradores} fecha={new Date(row.updated_at)} />
      </div>
      <DossierVisto token={token} />
    </main>
  );
}
