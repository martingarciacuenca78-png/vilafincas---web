import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLoggedIn, supabaseAdmin } from "@/lib/admin";
import { fechaHora } from "@/lib/crm";
import { asuntoInforme, datosInforme, htmlInforme, informesAutoActivos, textoInforme } from "@/lib/informe-propietario";
import PanelNav from "../../../PanelNav";
import { guardarOpinion } from "../../informe-actions";
import { AccionesInforme, AjustesInforme } from "./InformeUI";

export const metadata: Metadata = { title: "Informe al propietario · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

export default async function InformePropietario({ params }: PageProps<"/panel/pisos/[id]/informe">) {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = supabaseAdmin();
  const d = await datosInforme(db, id);
  if (!d) notFound();
  const sinSQL = !d.vistas.medido;
  const { data: visitas } = await db.from("citas").select("id,inicio_at,opinion").eq("piso_id", id).eq("tipo", "visita").eq("estado", "hecha")
    .gte("inicio_at", d.desde).order("inicio_at", { ascending: false });
  const html = htmlInforme(d);
  const auto = informesAutoActivos();
  const email = d.propietario?.email ?? null;
  return (
    <main className="panel">
      <PanelNav active="/panel/pisos" />
      <p className="crumbs-p"><Link href={`/panel/pisos/${id}`}>← {d.piso.titulo}</Link></p>
      <h1>Informe semanal al propietario</h1>
      {sinSQL && <p className="panel-error">Para que el informe funcione del todo, ejecuta una vez el SQL <b>0012_informe_propietario.sql</b> en Supabase (SQL Editor).</p>}

      <section className="crm-box">
        <h2 className="pf-h">Para quién</h2>
        {!d.propietario && (
          <p className="panel-empty">
            Este piso no tiene propietario vinculado. En la <Link href={`/panel/pisos/${id}`}>ficha del piso</Link>, en «Clientes de este piso», vincula su contacto como <b>Propietario</b>.
          </p>
        )}
        {d.propietario && (
          <p>
            <Link href={`/panel/contactos/${d.propietario.id}`}><b>{d.propietario.nombre}</b></Link>{" · "}
            {email ?? <span className="panel-error" style={{ display: "inline" }}>falta su email: añádelo en su ficha</span>}
          </p>
        )}
        <p className="crm-t-meta">
          {auto
            ? d.piso.informe_activo ? "Se envía solo cada lunes a las 9:00." : "Pausado: este piso no recibe el informe automático."
            : "Cuando tengamos el dominio propio se enviará solo cada lunes. Mientras, cada lunes os llega un aviso y lo enviáis desde vuestro email con «Copiar» o «Abrir en mi email»."}
          {d.ultimoEnvio && <> · Último enviado: {fechaHora.format(new Date(d.ultimoEnvio.created_at))}</>}
        </p>
        {d.propietario && <AccionesInforme pisoId={id} html={html} texto={textoInforme(d)} asunto={asuntoInforme(d)} email={email} auto={auto} />}
      </section>

      <section className="crm-box">
        <h2 className="pf-h">Vuestra recomendación</h2>
        <p className="crm-t-meta">Si no escribís nada, salen las recomendaciones automáticas:</p>
        <ul className="crm-t-meta">{d.recomendaciones.map((r) => <li key={r}>{r}</li>)}</ul>
        <AjustesInforme pisoId={id} nota={d.piso.informe_nota} activo={d.piso.informe_activo} />
      </section>

      <section className="crm-box">
        <h2 className="pf-h">Qué dijeron los compradores <small className="pf-help">visitas hechas esta semana · sale sin su nombre</small></h2>
        {(visitas ?? []).length === 0 && (
          <p className="panel-empty">Ninguna visita marcada como hecha esta semana. En la <Link href="/panel/agenda">Agenda</Link>, al pulsar «✓ Hecha», escribe cómo fue y saldrá aquí.</p>
        )}
        {(visitas ?? []).map((v) => (
          <form key={v.id} action={guardarOpinion} className="crm-act-row inf-opinion">
            <input type="hidden" name="cita_id" value={v.id} /><input type="hidden" name="piso_id" value={id} />
            <span className="crm-t-meta">{fechaHora.format(new Date(v.inicio_at))}</span>
            <input name="opinion" defaultValue={v.opinion ?? ""} maxLength={2000} placeholder="Ej.: Le gusta la luz, la cocina la ve pequeña" aria-label="Opinión del comprador" />
            <button className="panel-link">Guardar</button>
          </form>
        ))}
      </section>

      <h2 className="pf-h">Vista previa</h2>
      <iframe title="Vista previa del informe" srcDoc={html} className="inf-preview" sandbox="" />
    </main>
  );
}
