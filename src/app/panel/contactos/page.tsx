import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { CONTACTO_COLS, TIPOS_CONTACTO, avisoSQL, hace, listUsuarios, telLocal, type Contacto, type TipoContacto } from "@/lib/crm";
import PanelNav from "../PanelNav";

export const metadata: Metadata = { title: "Contactos · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

export default async function Contactos({ searchParams }: PageProps<"/panel/contactos">) {
  const ses = await requireSession();
  const sp = await searchParams;
  const qtxt = typeof sp.q === "string" ? sp.q.replace(/[,()%*\\]/g, " ").trim().slice(0, 60) : "";
  const tipo = typeof sp.tipo === "string" && sp.tipo in TIPOS_CONTACTO ? (sp.tipo as TipoContacto) : null;
  const mios = sp.mios === "1" && !!ses.usuarioId;
  const etiqueta = typeof sp.etiqueta === "string" ? sp.etiqueta.slice(0, 40) : "";

  const db = supabaseAdmin();
  let q = db.from("contactos").select(CONTACTO_COLS, { count: "exact" }).order("ultima_actividad_at", { ascending: false }).limit(300);
  if (qtxt) {
    const tel = telLocal(qtxt);
    q = q.or([`nombre.ilike.%${qtxt}%`, `email.ilike.%${qtxt}%`, /^\+?\d{3,}$/.test(tel) ? `telefono.ilike.%${tel}%` : null].filter(Boolean).join(","));
  }
  if (tipo) q = q.eq("tipo", tipo);
  if (mios) q = q.eq("asignado_a", ses.usuarioId!);
  if (etiqueta) q = q.contains("etiquetas", [etiqueta]);
  const [{ data, error, count }, usuarios, pend] = await Promise.all([
    q, listUsuarios(db, false), db.from("tareas").select("contacto_id").is("hecha_at", null).not("contacto_id", "is", null).limit(2000),
  ]);
  const rows = (data ?? []) as Contacto[];
  const nombres = Object.fromEntries(usuarios.map((u) => [u.id, u.nombre]));
  const tareasPend: Record<string, number> = {};
  for (const t of pend.data ?? []) tareasPend[t.contacto_id] = (tareasPend[t.contacto_id] ?? 0) + 1;

  const link = (cambios: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const base: Record<string, string | null> = { q: qtxt || null, tipo, mios: mios ? "1" : null, etiqueta: etiqueta || null, ...cambios };
    for (const [k, v] of Object.entries(base)) if (v) p.set(k, v);
    return `/panel/contactos${p.size ? `?${p}` : ""}`;
  };

  return (
    <main className="panel">
      <PanelNav active="/panel/contactos" />
      <div className="crm-head">
        <h1>Contactos <small>· {count ?? 0}</small></h1>
        <span className="crm-head-actions">
          <Link href="/panel/contactos/importar" className="panel-link">Importar</Link>
          <a href="/panel/contactos/exportar" className="panel-link" download>Descargar Excel (CSV)</a>
          <Link href="/panel/contactos/nuevo" className="btn">+ Nuevo contacto</Link>
        </span>
      </div>

      <form className="crm-search" action="/panel/contactos">
        <input name="q" defaultValue={qtxt} placeholder="Buscar por nombre, teléfono o email…" aria-label="Buscar" />
        {tipo && <input type="hidden" name="tipo" value={tipo} />}
        {mios && <input type="hidden" name="mios" value="1" />}
        <button className="btn">Buscar</button>
      </form>

      <nav className="panel-tabs" aria-label="Filtrar">
        <Link href={link({ tipo: null })} className={!tipo ? "on" : ""}>Todos</Link>
        {Object.entries(TIPOS_CONTACTO).map(([v, l]) => <Link key={v} href={link({ tipo: v })} className={tipo === v ? "on" : ""}>{l}</Link>)}
        {ses.usuarioId && <Link href={link({ mios: mios ? null : "1" })} className={mios ? "on" : ""}>👤 Solo los míos</Link>}
        {etiqueta && <Link href={link({ etiqueta: null })} className="on">#{etiqueta} ✕</Link>}
      </nav>

      {error && <p className="panel-error">{avisoSQL(error.code)}</p>}
      {!error && rows.length === 0 && <p className="panel-empty">No hay contactos {qtxt || tipo ? "con ese filtro" : "todavía"}.</p>}

      <ul className="crm-list">
        {rows.map((c) => {
          const tel = telLocal(c.telefono);
          return (
            <li key={c.id}>
              <Link href={`/panel/contactos/${c.id}`} className="crm-li-main">
                <span className={`crm-tipo t-${c.tipo}`}>{TIPOS_CONTACTO[c.tipo]}</span>
                <b>{c.nombre}</b>
                <span className="crm-li-meta">
                  {hace(c.ultima_actividad_at)}{c.asignado_a && nombres[c.asignado_a] ? ` · 👤 ${nombres[c.asignado_a]}` : ""}
                  {tareasPend[c.id] ? ` · ⏰ ${tareasPend[c.id]} pendiente${tareasPend[c.id] > 1 ? "s" : ""}` : ""}
                </span>
              </Link>
              <span className="crm-li-tags">{c.etiquetas.map((e) => <Link key={e} href={link({ etiqueta: e })}>#{e}</Link>)}</span>
              <span className="crm-li-contact">
                {tel && <a href={`tel:${tel.startsWith("+") ? tel : `+34${tel}`}`} aria-label={`Llamar a ${c.nombre}`}>📞</a>}
                {tel && <a href={`https://wa.me/${tel.startsWith("+") ? tel.slice(1) : `34${tel}`}`} target="_blank" rel="noreferrer" aria-label="WhatsApp">💬</a>}
                {c.email && <a href={`mailto:${c.email}`} aria-label="Email">✉️</a>}
              </span>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
