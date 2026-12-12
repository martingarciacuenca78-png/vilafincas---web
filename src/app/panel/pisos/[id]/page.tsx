import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLoggedIn, supabaseAdmin } from "@/lib/admin";
import { type Piso } from "@/lib/pisos";
import PanelNav from "../../PanelNav";
import FotosManager from "../FotosManager";
import PisoForm from "../PisoForm";
import { deletePiso } from "../actions";
import DeleteButton from "../DeleteButton";

export const metadata: Metadata = { title: "Editar piso · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

export default async function EditarPiso({ params, searchParams }: PageProps<"/panel/pisos/[id]">) {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const { id } = await params;
  const nuevo = (await searchParams).nuevo === "1";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabaseAdmin().from("pisos").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as Piso;
  const sinColumnaTour = !("tour_url" in data);
  const visible = p.estado === "publicado" || p.estado === "reservado";
  return (
    <main className="panel">
      <PanelNav active="/panel/pisos" />
      <p className="crumbs-p"><Link href="/panel/pisos">← Pisos</Link>{visible && <> · <a href={`/pisos/${p.slug}`} target="_blank" rel="noreferrer">Ver en la web ↗</a></>}</p>
      <h1>{p.titulo}</h1>
      {nuevo && <p className="pf-ok">Piso creado ✓ Ahora sube las fotos. Cuando esté listo, cambia el estado a «Publicado» y guarda.</p>}
      <FotosManager id={p.id} fotos={p.fotos} />
      <h2 className="pf-h">Datos del piso</h2>
      {sinColumnaTour && <p className="panel-error">Para poder guardar el <b>tour 3D</b>, ejecuta una vez el SQL <b>0005_tour_3d.sql</b> en Supabase (SQL Editor).</p>}
      <PisoForm p={p} />
      <form action={deletePiso} className="pf-delete">
        <input type="hidden" name="id" value={p.id} />
        <DeleteButton />
      </form>
    </main>
  );
}
