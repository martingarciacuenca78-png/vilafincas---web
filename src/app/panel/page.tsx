import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ESTADOS, ESTADO_LABEL, isLoggedIn, supabaseAdmin, type Estado } from "@/lib/admin";
import { logout } from "./actions";
import LeadEditor from "./LeadEditor";

export const metadata: Metadata = { title: "Contactos · VILAFINCAS", robots: { index: false, follow: false } };
// Página privada que depende de la sesión: se genera en cada visita.
export const instant = false;

type Row = {
  id: string; created_at: string; tipo: string; municipio: string; cp: string; plazo: string; anunciada: string;
  nombre: string; telefono: string; email: string; puntuacion: number; estado: Estado; notas: string | null; origen: string | null;
};

const fecha = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });

export default async function Panel({ searchParams }: PageProps<"/panel">) {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const sp = await searchParams;
  const filtro = typeof sp.estado === "string" && (ESTADOS as readonly string[]).includes(sp.estado) ? (sp.estado as Estado) : null;

  const { data, error } = await supabaseAdmin()
    .from("leads")
    .select("id,created_at,tipo,municipio,cp,plazo,anunciada,nombre,telefono,email,puntuacion,estado,notas,origen")
    .order("created_at", { ascending: false })
    .limit(500);
  const all = (data ?? []) as Row[];
  const rows = filtro ? all.filter((r) => r.estado === filtro) : all;
  const count = (e: Estado) => all.filter((r) => r.estado === e).length;

  return (
    <main className="panel">
      <header className="panel-top">
        <p className="brand">VILA<span>FINCAS</span> <small>Contactos</small></p>
        <form action={logout}><button className="panel-link">Salir</button></form>
      </header>

      <nav className="panel-tabs" aria-label="Filtrar por estado">
        <Link href="/panel" className={!filtro ? "on" : ""}>Todos <b>{all.length}</b></Link>
        {ESTADOS.map((e) => (
          <Link key={e} href={`/panel?estado=${e}`} className={filtro === e ? "on" : ""}>
            {ESTADO_LABEL[e]} <b>{count(e)}</b>
          </Link>
        ))}
      </nav>

      {error && <p className="panel-error">No se han podido cargar los contactos ({error.code}).</p>}
      {!error && rows.length === 0 && <p className="panel-empty">No hay contactos {filtro ? "en este estado" : "todavía"}.</p>}

      <ul className="panel-list">
        {rows.map((r) => {
          const tel = r.telefono.replace(/^\+34/, "");
          return (
            <li key={r.id} className={`panel-lead est-${r.estado}`}>
              <div className="pl-head">
                <div>
                  <h2>{r.nombre}</h2>
                  <p className="pl-meta">{fecha.format(new Date(r.created_at))} · {r.origen ?? "web"}</p>
                </div>
                <span className="pl-score" title="Puntuación de interés">{r.puntuacion}</span>
              </div>
              <div className="pl-contact">
                <a href={`tel:+34${tel}`}>📞 {tel}</a>
                <a href={`https://wa.me/34${tel}`} target="_blank" rel="noreferrer">WhatsApp</a>
                <a href={`mailto:${r.email}`}>✉️ {r.email}</a>
              </div>
              <dl className="pl-data">
                <div><dt>Vivienda</dt><dd>{r.tipo}</dd></div>
                <div><dt>Zona</dt><dd>{r.municipio} ({r.cp})</dd></div>
                <div><dt>Plazo</dt><dd>{r.plazo}</dd></div>
                <div><dt>¿Anunciada?</dt><dd>{r.anunciada}</dd></div>
              </dl>
              <LeadEditor id={r.id} estado={r.estado} notas={r.notas ?? ""} />
            </li>
          );
        })}
      </ul>
    </main>
  );
}
