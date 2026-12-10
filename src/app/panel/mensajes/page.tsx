import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isLoggedIn, supabaseAdmin } from "@/lib/admin";
import { ESTADOS_MSG, ESTADO_MSG_LABEL, MOTIVOS, type EstadoMsg, type Motivo } from "@/lib/mensaje";
import PanelNav from "../PanelNav";
import MensajeEditor from "./MensajeEditor";

export const metadata: Metadata = { title: "Mensajes · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

type Row = {
  id: string; created_at: string; nombre: string; telefono: string; email: string; mensaje: string | null; motivo: Motivo;
  piso_id: string | null; piso_titulo: string | null; estado: EstadoMsg; notas: string | null;
};
const fecha = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });

export default async function Mensajes({ searchParams }: PageProps<"/panel/mensajes">) {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const sp = await searchParams;
  const filtro = typeof sp.estado === "string" && (ESTADOS_MSG as readonly string[]).includes(sp.estado) ? (sp.estado as EstadoMsg) : null;
  const { data, error } = await supabaseAdmin().from("mensajes")
    .select("id,created_at,nombre,telefono,email,mensaje,motivo,piso_id,piso_titulo,estado,notas")
    .order("created_at", { ascending: false }).limit(500);
  const all = (data ?? []) as Row[];
  const rows = filtro ? all.filter((r) => r.estado === filtro) : all;
  return (
    <main className="panel">
      <PanelNav active="/panel/mensajes" />
      <nav className="panel-tabs" aria-label="Filtrar por estado">
        <Link href="/panel/mensajes" className={!filtro ? "on" : ""}>Todos <b>{all.length}</b></Link>
        {ESTADOS_MSG.map((e) => (
          <Link key={e} href={`/panel/mensajes?estado=${e}`} className={filtro === e ? "on" : ""}>{ESTADO_MSG_LABEL[e]} <b>{all.filter((r) => r.estado === e).length}</b></Link>
        ))}
      </nav>
      {error && <p className="panel-error">No se han podido cargar los mensajes ({error.code}). Si es la primera vez, ejecuta el SQL <b>0004_pisos_mensajes.sql</b> en Supabase.</p>}
      {!error && rows.length === 0 && <p className="panel-empty">No hay mensajes {filtro ? "en este estado" : "todavía"}.</p>}
      <ul className="panel-list">
        {rows.map((r) => {
          const tel = r.telefono.replace(/^\+34/, "");
          return (
            <li key={r.id} className={`panel-lead msg-${r.estado}`}>
              <div className="pl-head">
                <div>
                  <h2>{r.nombre}</h2>
                  <p className="pl-meta">{fecha.format(new Date(r.created_at))} · {MOTIVOS[r.motivo] ?? r.motivo}</p>
                </div>
                {r.motivo === "visita" && <span className="pp-st publicado">Visita</span>}
              </div>
              <div className="pl-contact">
                <a href={`tel:+34${tel}`}>📞 {tel}</a>
                <a href={`https://wa.me/34${tel}`} target="_blank" rel="noreferrer">WhatsApp</a>
                <a href={`mailto:${r.email}`}>✉️ {r.email}</a>
              </div>
              {r.piso_titulo && <p className="msg-piso">🏠 {r.piso_id ? <Link href={`/panel/pisos/${r.piso_id}`}>{r.piso_titulo}</Link> : r.piso_titulo}</p>}
              {r.mensaje && <p className="msg-text">{r.mensaje}</p>}
              <MensajeEditor id={r.id} estado={r.estado} notas={r.notas ?? ""} />
            </li>
          );
        })}
      </ul>
    </main>
  );
}
