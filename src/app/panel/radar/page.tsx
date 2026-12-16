import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { ahoraMs, avisoSQL, hace } from "@/lib/crm";
import { siteUrl } from "@/lib/email";
import { ESTADOS_RADAR, scriptGmail, type EstadoRadar } from "@/lib/radar";
import PanelNav from "../PanelNav";
import { estadoRadar, radarAlCRM } from "../radar-actions";

export const metadata: Metadata = { title: "Radar · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

type Anuncio = {
  id: string; created_at: string; updated_at: string; portal: string; url: string; titulo: string | null; municipio: string | null;
  precio: number | null; precio_anterior: number | null; bajadas: number; m2: number | null; habitaciones: number | null;
  particular: boolean | null; estado: EstadoRadar; contacto_id: string | null;
};
type EmailLog = { id: string; created_at: string; remitente: string | null; asunto: string | null; tipo: string; resumen: string | null };

const eur = (n: number) => n.toLocaleString("es-ES") + " €";

export default async function Radar({ searchParams }: PageProps<"/panel/radar">) {
  const ses = await requireSession();
  const sp = await searchParams;
  const estado = (typeof sp.estado === "string" && sp.estado in ESTADOS_RADAR ? sp.estado : "nuevo") as EstadoRadar;
  const muni = typeof sp.muni === "string" ? sp.muni : "";
  const db = supabaseAdmin();
  let q = db.from("radar_anuncios").select("*").eq("estado", estado).order("bajadas", { ascending: false }).order("updated_at", { ascending: false }).limit(200);
  if (muni) q = q.eq("municipio", muni);
  const [{ data, error }, ...conteos] = await Promise.all([
    q,
    ...Object.keys(ESTADOS_RADAR).map((e) => db.from("radar_anuncios").select("id", { count: "exact", head: true }).eq("estado", e)),
  ]);
  const { data: logs } = await db.from("radar_emails").select("id,created_at,remitente,asunto,tipo,resumen").order("created_at", { ascending: false }).limit(12);
  const anuncios = (data ?? []) as Anuncio[];
  const emails = (logs ?? []) as EmailLog[];
  const munis = [...new Set(anuncios.map((a) => a.municipio).filter(Boolean))] as string[];
  const ahora = ahoraMs();
  const admin = ses.rol === "admin";
  const secreto = process.env.CRON_SECRET ?? "";

  return (
    <main className="panel">
      <PanelNav active="/panel/radar" />
      <h1>Radar de captación</h1>
      <p className="pf-help">Pisos de particulares que llegan de las alertas de Idealista, Fotocasa y Habitaclia. Los que bajan de precio salen primero: son los propietarios con más prisa. Las consultas de compradores de los portales entran solas en Contactos.</p>
      {sp.err && <p className="panel-error">Escribe al menos el nombre del propietario.</p>}
      {error && <p className="panel-error">{avisoSQL(error.code)} (0011_radar.sql)</p>}

      <nav className="radar-tabs" aria-label="Estado">
        {(Object.keys(ESTADOS_RADAR) as EstadoRadar[]).map((e, i) => (
          <Link key={e} href={`/panel/radar?estado=${e}`} className={e === estado ? "on" : ""}>{ESTADOS_RADAR[e]} <small>{conteos[i].count ?? 0}</small></Link>
        ))}
        {munis.length > 1 && munis.map((m) => (
          <Link key={m} href={`/panel/radar?estado=${estado}${muni === m ? "" : `&muni=${encodeURIComponent(m)}`}`} className={`radar-m${muni === m ? " on" : ""}`}>{m}</Link>
        ))}
      </nav>

      {anuncios.length === 0 ? (
        <p className="panel-empty">{estado === "nuevo" ? "No hay anuncios nuevos. En cuanto lleguen alertas de los portales aparecerán aquí." : "Nada en esta lista."}</p>
      ) : (
        <div className="radar-list">
          {anuncios.map((a) => (
            <article key={a.id} className={`crm-box radar-card${a.bajadas ? " baja" : ""}`}>
              <div className="radar-top">
                <span className="radar-portal">{a.portal}</span>
                {a.particular && <span className="radar-tag">Particular</span>}
                {a.bajadas > 0 && <span className="radar-tag hot">⬇ Bajada{a.bajadas > 1 ? ` x${a.bajadas}` : ""}</span>}
                <small className="pf-help">{hace(a.created_at, ahora)}</small>
              </div>
              <h2 className="pf-h"><a href={a.url} target="_blank" rel="noopener noreferrer">{a.titulo ?? "Ver anuncio"}</a></h2>
              <p className="radar-datos">
                {a.precio && <b>{eur(a.precio)}</b>}
                {a.precio_anterior && <s>{eur(a.precio_anterior)}</s>}
                {[a.municipio, a.m2 && `${a.m2} m²`, a.habitaciones != null && `${a.habitaciones} hab.`, a.precio && a.m2 && `${Math.round(a.precio / a.m2).toLocaleString("es-ES")} €/m²`].filter(Boolean).join(" · ")}
              </p>
              <div className="radar-acc">
                <a className="btn ghost dark" href={a.url} target="_blank" rel="noopener noreferrer">Abrir anuncio</a>
                {a.contacto_id ? <Link className="btn ghost dark" href={`/panel/contactos/${a.contacto_id}`}>Ver ficha</Link> : (
                  <details className="radar-crm">
                    <summary className="btn ghost dark">Pasar al CRM</summary>
                    <form action={radarAlCRM} className="pf-grid">
                      <input type="hidden" name="id" value={a.id} />
                      <label>Nombre del propietario<input name="nombre" required /></label>
                      <label>Teléfono<input name="telefono" inputMode="tel" /></label>
                      <button className="btn">Crear ficha</button>
                    </form>
                  </details>
                )}
                {(["contactado", "captado", "descartado", "nuevo"] as EstadoRadar[]).filter((e) => e !== a.estado).map((e) => (
                  <form key={e} action={estadoRadar}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="estado" value={e} />
                    <button className="panel-link">{e === "nuevo" ? "Volver a nuevos" : ESTADOS_RADAR[e]}</button></form>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      <details className="crm-box crm-det">
        <summary><h2 className="pf-h">Cómo contactar sin problemas</h2></summary>
        <ul className="radar-ayuda">
          <li>Escribe primero por el chat del propio portal: es el canal que el propietario ha abierto.</li>
          <li>Si el anuncio dice «no agencias», respétalo y descártalo.</li>
          <li>Nada de llamadas en frío a teléfonos sacados de otro sitio: la ley de telecomunicaciones exige consentimiento para llamadas comerciales.</li>
          <li>Ofrece algo útil: valoración gratuita con ventas reales de su calle, compradores que ya buscan en su zona. Enlace: {siteUrl()}/valorar</li>
        </ul>
      </details>

      {admin && (
        <details className="crm-box crm-det">
          <summary><h2 className="pf-h">Configurar el radar (una sola vez)</h2></summary>
          <ol className="radar-ayuda">
            <li>En Idealista y Fotocasa, con el Gmail de la agencia, crea búsquedas guardadas de tus zonas con el filtro <b>«Particulares»</b> y activa <b>«Avisarme por email»</b> (nuevos anuncios y bajadas de precio).</li>
            <li>Abre <a href="https://script.google.com" target="_blank" rel="noopener noreferrer">script.google.com</a> con ese Gmail → Nuevo proyecto → borra lo que haya y pega el código de abajo → Guardar.</li>
            <li>Arriba elige la función <b>instalar</b> y pulsa <b>Ejecutar</b>. Acepta los permisos. Desde ahí revisa el correo cada 5 minutos.</li>
            <li>Las consultas de compradores de tus anuncios en portales también entran solas si llegan a ese Gmail.</li>
          </ol>
          {secreto ? <textarea className="radar-script" readOnly rows={14} defaultValue={scriptGmail(`${siteUrl()}/api/radar`, secreto)} /> : <p className="panel-error">Falta CRON_SECRET en Vercel.</p>}
          <p className="pf-help">El código lleva tu clave secreta: no lo compartas.</p>
        </details>
      )}

      <section className="crm-box">
        <h2 className="pf-h">Últimos emails recibidos</h2>
        {emails.length === 0 ? <p className="panel-empty">Aún no ha llegado ninguno.</p> : (
          <ul className="radar-log">
            {emails.map((m) => <li key={m.id}><small>{hace(m.created_at, ahora)}</small> <b>{m.tipo === "alerta" ? "🏠" : m.tipo === "consulta" ? "🙋" : "·"}</b> {m.asunto} <span className="pf-help">→ {m.resumen ?? "procesando"}</span></li>)}
          </ul>
        )}
      </section>
    </main>
  );
}
