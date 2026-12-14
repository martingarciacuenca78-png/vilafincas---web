import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { avisoSQL, desdeAhora, euros, listUsuarios } from "@/lib/crm";
import { ESTADOS_OP, comision, parteAgente, type Operacion } from "@/lib/extras";
import PanelNav from "../PanelNav";
import { OperacionForm } from "../extras-ui";
import { borrarOperacion } from "../extras-actions";

export const metadata: Metadata = { title: "Operaciones · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

const fecha = (d: string | null) => (d ? new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)) : "—");

export default async function Operaciones({ searchParams }: PageProps<"/panel/operaciones">) {
  const ses = await requireSession();
  const sp = await searchParams;
  const db = supabaseAdmin();
  const [{ data, error }, pisosRes, contactosRes, usuarios] = await Promise.all([
    db.from("operaciones").select("*").order("created_at", { ascending: false }).limit(500),
    db.from("pisos").select("id,titulo,ref").order("created_at", { ascending: false }).limit(300),
    db.from("contactos").select("id,nombre,tipo").order("nombre").limit(3000),
    listUsuarios(db, false),
  ]);
  const ops = (data ?? []) as Operacion[];
  const pisos = (pisosRes.data ?? []).map((p) => ({ id: p.id as string, titulo: `${p.ref ? `${p.ref} · ` : ""}${p.titulo}` }));
  const contactos = contactosRes.data ?? [];
  const nombreC = new Map(contactos.map((c) => [c.id, c.nombre]));
  const nombreU = new Map(usuarios.map((u) => [u.id, u.nombre]));
  const año = desdeAhora(0).slice(0, 4);

  const vivas = ops.filter((o) => o.estado !== "caida");
  const pendienteCobro = vivas.filter((o) => o.estado !== "cobrada").reduce((s, o) => s + comision(o), 0);
  const cobradoAño = ops.filter((o) => o.estado === "cobrada" && (o.fecha_cobro ?? o.fecha_escritura ?? o.created_at).startsWith(año)).reduce((s, o) => s + comision(o), 0);
  const vendidoAño = ops.filter((o) => ["escriturada", "cobrada"].includes(o.estado) && (o.fecha_escritura ?? o.created_at).startsWith(año)).length;

  // Comisiones por agente este año (operaciones escrituradas o cobradas).
  const porAgente = new Map<string, { n: number; honorarios: number; agente: number }>();
  for (const o of ops) {
    if (!["escriturada", "cobrada"].includes(o.estado) || !(o.fecha_escritura ?? o.created_at).startsWith(año)) continue;
    const k = o.agente_id ? nombreU.get(o.agente_id) ?? "—" : "Sin agente";
    const v = porAgente.get(k) ?? { n: 0, honorarios: 0, agente: 0 };
    porAgente.set(k, { n: v.n + 1, honorarios: v.honorarios + comision(o), agente: v.agente + parteAgente(o) });
  }

  return (
    <main className="panel">
      <PanelNav active="/panel/operaciones" />
      <h1>Operaciones y comisiones</h1>
      {error && <p className="panel-error">{avisoSQL(error.code)} (0009_plantillas_docs_operaciones.sql)</p>}
      {typeof sp.ok === "string" && <p className="pf-ok">Operación creada ✓ El piso se ha marcado como reservado y queda en el historial del vendedor y del comprador.</p>}

      <div className="crm-kpis">
        <div><b>{vivas.filter((o) => o.estado === "reservada" || o.estado === "arras").length}</b><span>en curso (reserva o arras)</span></div>
        <div><b>{euros(pendienteCobro) || "0 €"}</b><span>honorarios pendientes de cobro</span></div>
        <div className="good"><b>{euros(cobradoAño) || "0 €"}</b><span>cobrado en {año}</span></div>
        <div><b>{vendidoAño}</b><span>ventas escrituradas en {año}</span></div>
      </div>

      <details className="crm-box crm-det">
        <summary><h2 className="pf-h">+ Nueva operación</h2></summary>
        <OperacionForm pisos={pisos} contactos={contactos} usuarios={usuarios} />
      </details>

      {ops.length === 0 && !error && <p className="panel-empty">Aún no hay operaciones. Crea una cuando se reserve un piso.</p>}
      <ul className="crm-ops">
        {ops.map((o) => (
          <li key={o.id} className={`op-${o.estado}`}>
            <details className="crm-det">
              <summary>
                <span className="crm-op-head">
                  <b>{o.titulo}</b>
                  <span className={`crm-op-st st-${o.estado}`}>{ESTADOS_OP[o.estado]}</span>
                  <span className="crm-t-meta">
                    {o.precio ? euros(o.precio) : "sin precio"} · honorarios {euros(comision(o)) || "—"}
                    {o.agente_id && nombreU.get(o.agente_id) ? ` · 👤 ${nombreU.get(o.agente_id)}` : ""}
                    {o.fecha_escritura ? ` · escritura ${fecha(o.fecha_escritura)}` : o.fecha_arras ? ` · arras ${fecha(o.fecha_arras)}` : ""}
                  </span>
                </span>
              </summary>
              <p className="crm-t-meta">
                {o.vendedor_id && <>Vende: <Link href={`/panel/contactos/${o.vendedor_id}`}>{nombreC.get(o.vendedor_id)}</Link> · </>}
                {o.comprador_id && <>Compra: <Link href={`/panel/contactos/${o.comprador_id}`}>{nombreC.get(o.comprador_id)}</Link> · </>}
                {o.piso_id && <Link href={`/panel/pisos/${o.piso_id}`}>Ver piso</Link>}
              </p>
              {["escriturada", "cobrada"].includes(o.estado) && (o.vendedor_id || o.comprador_id) && (
                <p className="crm-t-meta">🎁 Pedidles que os recomienden:{" "}
                  {[o.vendedor_id, o.comprador_id].filter(Boolean).map((c, i) => <span key={c}>{i ? " · " : ""}<Link href={`/panel/contactos/${c}`}>{nombreC.get(c!)}</Link></span>)}
                  {" "}(en su ficha, «Invitar a recomendarnos»)</p>
              )}
              <OperacionForm o={o} pisos={pisos} contactos={contactos} usuarios={usuarios} />
              {ses.rol === "admin" && (
                <form action={borrarOperacion} className="pf-delete"><input type="hidden" name="id" value={o.id} /><button className="panel-link danger">Borrar operación</button></form>
              )}
            </details>
          </li>
        ))}
      </ul>

      {porAgente.size > 0 && (
        <section className="crm-box">
          <h2 className="pf-h">Comisiones por agente en {año} <small className="pf-help">operaciones escrituradas o cobradas</small></h2>
          <div className="crm-table-wrap">
            <table className="crm-table">
              <thead><tr><th>Agente</th><th>Operaciones</th><th>Honorarios agencia</th><th>Comisión del agente</th></tr></thead>
              <tbody>{[...porAgente].map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v.n}</td><td>{euros(v.honorarios)}</td><td>{euros(v.agente) || "—"}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
