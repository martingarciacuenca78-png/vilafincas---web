import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { fechaHora, etapaLabel } from "@/lib/crm";
import { ESTADOS_RECOMPENSA, VIAS, enlaceReferido, getAjustes, textoInvitacion, type EstadoRecompensa } from "@/lib/referidos";
import PanelNav from "../PanelNav";
import { AjustesReferidos, ApuntarRecomendacion, InvitarReferidos, RecompensaForm } from "../referidos-ui";
import { activarEnlace, borrarRecomendacion } from "../referidos-actions";

export const metadata: Metadata = { title: "Referidos · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

type C = { id: string; nombre: string; telefono: string | null; tipo: string; etapa: string };
type Rec = { id: string; created_at: string; contacto_id: string; codigo: string; activo: boolean; invitado_at: string | null; contactos: C | null };
type Ref = {
  id: string; created_at: string; recomendador_id: string; contacto_id: string; via: keyof typeof VIAS; ya_estaba: boolean;
  recompensa_estado: EstadoRecompensa; recompensa: string | null; entregada_at: string | null; notas: string | null; contactos: C | null;
};

export default async function Referidos() {
  const ses = await requireSession();
  const db = supabaseAdmin();
  const [ajustes, recRes, refRes, contactosRes, opsRes] = await Promise.all([
    getAjustes(db),
    db.from("recomendadores").select("id,created_at,contacto_id,codigo,activo,invitado_at,contactos(id,nombre,telefono,tipo,etapa)").order("created_at", { ascending: false }).limit(1000),
    db.from("referidos").select("id,created_at,recomendador_id,contacto_id,via,ya_estaba,recompensa_estado,recompensa,entregada_at,notas,contactos(id,nombre,telefono,tipo,etapa)").order("created_at", { ascending: false }).limit(1000),
    db.from("contactos").select("id,nombre").order("nombre").limit(3000),
    db.from("operaciones").select("id,titulo,estado,vendedor_id,comprador_id,fecha_escritura,updated_at").in("estado", ["escriturada", "cobrada"]).order("updated_at", { ascending: false }).limit(60),
  ]);
  const sinSQL = !!ajustes.error || !!recRes.error;
  const recs = (recRes.data ?? []) as unknown as Rec[];
  const refs = (refRes.data ?? []) as unknown as Ref[];
  const recDe = new Map(recs.map((r) => [r.id, r]));
  const recPorContacto = new Map(recs.map((r) => [r.contacto_id, r]));
  const nRefs = new Map<string, number>();
  for (const r of refs) nRefs.set(r.recomendador_id, (nRefs.get(r.recomendador_id) ?? 0) + 1);
  const porEntregar = refs.filter((r) => r.recompensa_estado === "a_entregar");
  const cerradas = refs.filter((r) => r.recompensa_estado === "a_entregar" || r.recompensa_estado === "entregada").length;

  // Clientes con operación cerrada que aún no han recibido la invitación: el mejor momento para pedir recomendaciones.
  const ids = new Set<string>();
  for (const o of opsRes.data ?? []) for (const c of [o.vendedor_id, o.comprador_id]) if (c && !recPorContacto.get(c)?.invitado_at) ids.add(c);
  const { data: porInvitarData } = ids.size ? await db.from("contactos").select("id,nombre,telefono").in("id", [...ids].slice(0, 30)) : { data: [] };
  const porInvitar = porInvitarData ?? [];
  const invitacionDe = (contactoId: string, nombre: string) => {
    const r = recPorContacto.get(contactoId);
    return r ? { enlace: enlaceReferido(r.codigo), texto: textoInvitacion(ajustes, nombre, r.codigo) } : null;
  };

  return (
    <main className="panel">
      <PanelNav active="/panel/referidos" />
      <h1>Programa de referidos</h1>
      <p className="pf-help">
        Cada cliente, vecino o conocido tiene su enlace personal para recomendaros. Quien llega por él queda apuntado como «recomendado por…» y,
        cuando escrituráis o cobráis su operación, aquí y en «Hoy» os sale que toca entregar la recompensa. Página pública: <a href="/recomienda" target="_blank">/recomienda</a>
      </p>
      {sinSQL && <p className="panel-error">Falta activar los referidos: ejecuta en Supabase el SQL 0014_referidos.sql.</p>}

      <div className="crm-kpis">
        <div><b>{recs.length}</b><span>personas con enlace</span></div>
        <div><b>{refs.length}</b><span>recomendaciones recibidas</span></div>
        <div className="good"><b>{cerradas}</b><span>operaciones cerradas por recomendación</span></div>
        <div className={porEntregar.length ? "bad" : ""}><b>{porEntregar.length}</b><span>recompensas por entregar</span></div>
      </div>

      {porEntregar.length > 0 && (
        <section className="crm-box">
          <h2 className="pf-h">🎁 Recompensas por entregar</h2>
          <ul className="crm-ops">
            {porEntregar.map((r) => {
              const rec = recDe.get(r.recomendador_id);
              return (
                <li key={r.id} className="op-cobrada">
                  <p><Link href={`/panel/contactos/${rec?.contacto_id}`}><b>{rec?.contactos?.nombre}</b></Link> recomendó a <Link href={`/panel/contactos/${r.contacto_id}`}>{r.contactos?.nombre}</Link> y se ha cerrado su operación.</p>
                  <RecompensaForm id={r.id} estado={r.recompensa_estado} recompensa={r.recompensa} notas={r.notas} porDefecto={ajustes.recompensa} />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {porInvitar.length > 0 && (
        <section className="crm-box">
          <h2 className="pf-h">Clientes con operación cerrada sin invitar <small className="pf-help">acaban de trabajar con vosotros: es el mejor momento para pedirles que os recomienden</small></h2>
          <ul className="crm-ops">
            {porInvitar.map((c) => (
              <li key={c.id} className="op-escriturada">
                <p><Link href={`/panel/contactos/${c.id}`}><b>{c.nombre}</b></Link></p>
                <InvitarReferidos contactoId={c.id} telefono={c.telefono} inicial={invitacionDe(c.id, c.nombre)} compacto />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="crm-box">
        <h2 className="pf-h">Recomendaciones <small className="pf-help">{refs.length}</small></h2>
        {refs.length === 0 && !sinSQL && <p className="panel-empty">Aún no hay ninguna. Llegarán cuando alguien use un enlace o cuando apuntéis una a mano.</p>}
        <ul className="crm-ops">
          {refs.map((r) => {
            const rec = recDe.get(r.recomendador_id);
            return (
              <li key={r.id} className={r.recompensa_estado === "entregada" ? "op-cobrada" : r.recompensa_estado === "no_aplica" ? "op-caida" : ""}>
                <details className="crm-det">
                  <summary>
                    <span className="crm-op-head">
                      <b>{r.contactos?.nombre ?? "—"}</b>
                      <span className="crm-op-st">{ESTADOS_RECOMPENSA[r.recompensa_estado]}</span>
                      <span className="crm-t-meta">
                        recomendado por {rec?.contactos?.nombre ?? "—"} · {fechaHora.format(new Date(r.created_at))} · {VIAS[r.via]}
                        {r.contactos ? ` · ${etapaLabel(r.contactos.tipo, r.contactos.etapa)}` : ""}
                        {r.ya_estaba ? " · ⚠️ ya estaba en el CRM" : ""}
                      </span>
                    </span>
                  </summary>
                  <p className="crm-t-meta">
                    <Link href={`/panel/contactos/${r.contacto_id}`}>Ficha de {r.contactos?.nombre}</Link> · <Link href={`/panel/contactos/${rec?.contacto_id}`}>Ficha de {rec?.contactos?.nombre}</Link>
                    {r.entregada_at ? ` · entregada el ${fechaHora.format(new Date(r.entregada_at))}` : ""}
                  </p>
                  <RecompensaForm id={r.id} estado={r.recompensa_estado} recompensa={r.recompensa} notas={r.notas} porDefecto={ajustes.recompensa} />
                  {ses.rol === "admin" && (
                    <form action={borrarRecomendacion} className="pf-delete"><input type="hidden" name="id" value={r.id} /><button className="panel-link danger">Quitar esta recomendación</button></form>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
        <h3 className="pf-h" style={{ fontSize: 16 }}>Apuntar una recomendación a mano <small className="pf-help">p. ej. alguien llama y dice «vengo de parte de…»</small></h3>
        <ApuntarRecomendacion contactos={contactosRes.data ?? []} />
      </section>

      <section className="crm-box">
        <h2 className="pf-h">Quién os recomienda <small className="pf-help">{recs.length} con enlace</small></h2>
        {recs.length === 0 && !sinSQL && <p className="panel-empty">Nadie tiene enlace todavía. Créalo desde la ficha de un cliente («🎁 Invitar a recomendarnos») o que se apunten en /recomienda.</p>}
        {recs.length > 0 && (
          <div className="crm-table-wrap">
            <table className="crm-table">
              <thead><tr><th>Persona</th><th>Recomendaciones</th><th>Invitado</th><th>Enlace</th><th></th></tr></thead>
              <tbody>
                {recs.map((r) => (
                  <tr key={r.id} style={r.activo ? undefined : { opacity: 0.55 }}>
                    <th scope="row"><Link href={`/panel/contactos/${r.contacto_id}`}>{r.contactos?.nombre ?? "—"}</Link></th>
                    <td>{nRefs.get(r.id) ?? 0}</td>
                    <td>{r.invitado_at ? fechaHora.format(new Date(r.invitado_at)) : "—"}</td>
                    <td><a href={enlaceReferido(r.codigo)} target="_blank" rel="noreferrer">/r/{r.codigo}</a></td>
                    <td>
                      <form action={activarEnlace}>
                        <input type="hidden" name="id" value={r.id} /><input type="hidden" name="activo" value={r.activo ? "0" : "1"} />
                        <button className="panel-link">{r.activo ? "Pausar enlace" : "Reactivar"}</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <details className="crm-box crm-det" open={!ajustes.recompensa && !sinSQL}>
        <summary><h2 className="pf-h">⚙️ Recompensa, mensaje y bases</h2></summary>
        <AjustesReferidos a={ajustes} />
      </details>
    </main>
  );
}
