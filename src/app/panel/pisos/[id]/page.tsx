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
import { encaje, textoWhatsApp, waLink, type PisoCruce, type Relacion } from "@/lib/cruce";
import { compradoresBuscando } from "@/lib/cruce-data";
import { siteUrl } from "@/lib/email";
import { euros, telLocal } from "@/lib/crm";
import { EnviarPiso, RelacionSelect } from "../../crm-ui";
import DocList from "../../DocList";
import { DocumentoForm } from "../../extras-ui";
import type { Documento } from "@/lib/extras";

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
  // CRM: clientes vinculados y compradores que encajan (si el SQL 0008 está ejecutado).
  const db = supabaseAdmin();
  const { data: rels, error: relError } = await db.from("contacto_pisos").select("id,contacto_id,relacion").eq("piso_id", id);
  const vinculados = (rels ?? []) as { id: string; contacto_id: string; relacion: Relacion }[];
  const ids = vinculados.map((r) => r.contacto_id);
  const { data: cs } = ids.length ? await db.from("contactos").select("id,nombre,telefono").in("id", ids) : { data: [] };
  const cmap = new Map((cs ?? []).map((c) => [c.id, c]));
  const ya = new Set(ids);
  const propietarioId = vinculados.find((r) => r.relacion === "propietario")?.contacto_id ?? null;
  const docsRes = await db.from("documentos").select("id,created_at,nombre,tipo,tamano,subido_por").eq("piso_id", id).order("created_at", { ascending: false });
  const encajan = relError ? [] : (await compradoresBuscando(db))
    .filter((c) => !ya.has(c.id)).map((c) => ({ c, e: encaje(data as PisoCruce, c) })).filter((x) => x.e.encaja)
    .sort((a, b) => b.e.puntos - a.e.puntos).slice(0, 30);
  return (
    <main className="panel">
      <PanelNav active="/panel/pisos" />
      <p className="crumbs-p"><Link href="/panel/pisos">← Pisos</Link>{visible && <> · <a href={`/pisos/${p.slug}`} target="_blank" rel="noreferrer">Ver en la web ↗</a></>}</p>
      <h1>{p.titulo}</h1>
      <Link href={`/panel/pisos/${p.id}/informe`} className="btn ghost dark pf-informe">📊 Informe semanal al propietario</Link>
      {propietarioId && <Link href={`/panel/contactos/${propietarioId}/dossier`} className="btn ghost dark pf-informe">📑 Dossier de captación</Link>}
      {nuevo && <p className="pf-ok">Piso creado ✓ Ahora sube las fotos. Cuando esté listo, cambia el estado a «Publicado» y guarda.</p>}
      <FotosManager id={p.id} fotos={p.fotos} />
      {!relError && (
        <section className="crm-box">
          <h2 className="pf-h">Clientes de este piso</h2>
          {vinculados.length === 0 && <p className="panel-empty">Nadie vinculado todavía (propietario, interesados, visitas…).</p>}
          <ul className="crm-mini">
            {vinculados.map((r) => (
              <li key={r.id} className="crm-rel">
                <Link href={`/panel/contactos/${r.contacto_id}`}>{cmap.get(r.contacto_id)?.nombre ?? "Contacto"}</Link>
                <RelacionSelect contactoId={r.contacto_id} pisoId={id} relacion={r.relacion} />
              </li>
            ))}
          </ul>
          <h2 className="pf-h">Compradores que encajan <small className="pf-help">{`${encajan.length} encajan${p.estado === "publicado" ? "" : " (aunque aún no está publicado)"}`}</small></h2>
          {encajan.length === 0 && <p className="panel-empty">Ningún comprador con búsqueda activa encaja (o ya los tienes vinculados).</p>}
          <ul className="crm-matches">
            {encajan.map(({ c, e }) => {
              const tel = telLocal(c.telefono);
              return (
                <li key={c.id}>
                  <span className="crm-score big">{e.puntos}%</span>
                  <div>
                    <Link href={`/panel/contactos/${c.id}`}><b>{c.nombre}</b></Link>
                    <p className="crm-t-meta">Busca {c.busca_municipios.join(", ") || "cualquier zona"}{c.busca_precio_max ? ` · hasta ${euros(c.busca_precio_max)}` : ""}{c.busca_habitaciones ? ` · ${c.busca_habitaciones}+ hab.` : ""}</p>
                    <p className="crm-t-meta">{e.motivos.join(" · ")}{e.fallos.length ? ` · ⚠️ ${e.fallos.join(", ")}` : ""}</p>
                  </div>
                  <EnviarPiso contactoId={c.id} pisoId={id} href={tel ? waLink(tel, textoWhatsApp(c.nombre, data as PisoCruce, `${siteUrl()}/pisos/${p.slug}`)) : null} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {!docsRes.error && (
        <section className="crm-box">
          <h2 className="pf-h">Documentos del piso <small className="pf-help">nota simple, certificado energético, encargo… (privados)</small></h2>
          <DocList docs={(docsRes.data ?? []) as Documento[]} />
          <DocumentoForm pisoId={id} />
        </section>
      )}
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
