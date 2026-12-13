import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { avisoSQL } from "@/lib/crm";
import { MUNICIPIOS } from "@/lib/lead";
import { euros } from "@/lib/valorador";
import PanelNav from "../PanelNav";
import { guardarPrecios } from "../valorador-actions";

export const metadata: Metadata = { title: "Valorador · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

type Precio = { municipio: string; eur_m2: number; fuente: string | null; updated_at: string };
type Val = { id: string; created_at: string; nombre: string; municipio: string; m2: number | null; valor_min: number | null; valor_max: number | null; origen: string | null; estado: string; contacto_id: string | null };

export default async function ValoradorPanel({ searchParams }: PageProps<"/panel/valorador">) {
  await requireSession();
  const sp = await searchParams;
  const db = supabaseAdmin();
  const [{ data: precios, error }, { data: vals }] = await Promise.all([
    db.from("precios_zona").select("*").order("municipio"),
    db.from("leads").select("id,created_at,nombre,municipio,m2,valor_min,valor_max,origen,estado,contacto_id").like("origen", "valorador%").order("created_at", { ascending: false }).limit(50),
  ]);
  const ps = (precios ?? []) as Precio[];
  const vs = (vals ?? []) as Val[];
  const sinPrecio = MUNICIPIOS.filter((m) => m !== "Otro municipio" && !ps.some((p) => p.municipio === m));
  const porOrigen = new Map<string, number>();
  for (const v of vs) porOrigen.set(v.origen ?? "valorador", (porOrigen.get(v.origen ?? "valorador") ?? 0) + 1);
  return (
    <main className="panel">
      <PanelNav active="/panel/valorador" />
      <h1>Valorador online</h1>
      <p className="pf-help">Página pública: <a href="/valorar" target="_blank">/valorar</a>. Para medir una campaña añade <b>?o=nombre</b> al enlace (ej. /valorar?o=buzoneo-gava). Cada valoración entra como propietario con tarea «Llamar» en Hoy.</p>
      {sp.ok === "1" && <p className="crm-ok">Precios guardados ✓</p>}
      {sp.ok === "0" && <p className="panel-error">No se han podido guardar los precios.</p>}
      {error && <p className="panel-error">{avisoSQL(error.code)} (0010_valorador.sql)</p>}

      <section className="crm-box">
        <h2 className="pf-h">Últimas valoraciones online <small className="pf-help">{vs.length} recientes</small></h2>
        {vs.length === 0 ? <p className="panel-empty">Aún nadie ha usado el valorador. Comparte el enlace <b>/valorar</b> en redes, WhatsApp, carteles y buzoneo.</p> : (
          <div className="crm-table-wrap">
            <table className="crm-table">
              <thead><tr><th>Fecha</th><th>Propietario</th><th>Zona</th><th>m²</th><th>Valoración</th><th>Origen</th><th>Estado</th></tr></thead>
              <tbody>{vs.map((v) => (
                <tr key={v.id}>
                  <td>{new Date(v.created_at).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" })}</td>
                  <th scope="row">{v.contacto_id ? <Link href={`/panel/contactos/${v.contacto_id}`}>{v.nombre}</Link> : v.nombre}</th>
                  <td>{v.municipio}</td><td>{v.m2 ?? "–"}</td>
                  <td>{v.valor_min && v.valor_max ? `${euros(v.valor_min)} – ${euros(v.valor_max)}` : "–"}</td>
                  <td>{(v.origen ?? "").replace(/^valorador:?/, "") || "web"}</td><td>{v.estado}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {porOrigen.size > 1 && <p className="pf-help">Por origen: {[...porOrigen].map(([o, n]) => `${o.replace(/^valorador:?/, "") || "web"} ${n}`).join(" · ")}</p>}
      </section>

      <section className="crm-box">
        <h2 className="pf-h">Precio de referencia por municipio</h2>
        <p className="pf-help">€/m² medio de los anuncios de la zona (Idealista, Fotocasa…). El valorador descuenta un 5 % de negociación y ajusta por tipo, estado, planta, ascensor y extras. Revísalo una vez al mes.</p>
        <form action={guardarPrecios}>
          <div className="pf-grid">
            {ps.map((p) => (
              <label key={p.municipio}>{p.municipio} <small className="pf-help">{p.fuente}</small>
                <input name={`p_${p.municipio}`} defaultValue={p.eur_m2} inputMode="numeric" />
              </label>
            ))}
            <label>Añadir municipio
              <input name="nuevo_municipio" list="munis" placeholder={sinPrecio[0] ?? "Nombre"} />
              <datalist id="munis">{sinPrecio.map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            <label>€/m² del nuevo<input name="nuevo_precio" inputMode="numeric" placeholder="3000" /></label>
          </div>
          <button className="btn" style={{ marginTop: 14 }}>Guardar precios</button>
        </form>
      </section>
    </main>
  );
}
