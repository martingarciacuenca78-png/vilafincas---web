import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { CITA_COLS, TAREA_COLS, avisoSQL, desdeAhora, hace, inicioDia, isoToMadridLocal, listUsuarios, type Cita, type Tarea } from "@/lib/crm";
import PanelNav from "../PanelNav";
import TareaList from "../TareaList";
import CitaList from "../CitaList";
import { EnviarPiso, TareaForm } from "../crm-ui";
import { textoWhatsApp, waLink } from "@/lib/cruce";
import { cruces, pisosEnVenta } from "@/lib/cruce-data";
import { siteUrl } from "@/lib/email";
import { euros, telLocal } from "@/lib/crm";

export const metadata: Metadata = { title: "Hoy · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

export default async function Hoy({ searchParams }: PageProps<"/panel/hoy">) {
  const ses = await requireSession();
  const sp = await searchParams;
  const todos = sp.ver === "todos" || !ses.usuarioId;
  const db = supabaseAdmin();
  const manana = inicioDia(1), semana = inicioDia(8);

  let q = db.from("tareas").select(TAREA_COLS).is("hecha_at", null).lt("vence_at", semana).order("vence_at").limit(300);
  if (!todos) q = q.or(`asignado_a.eq.${ses.usuarioId},asignado_a.is.null`);
  const hace14 = desdeAhora(-14 * 86_400_000);
  let qc = db.from("citas").select(CITA_COLS).gte("inicio_at", inicioDia(0)).lt("inicio_at", manana).neq("estado", "cancelada").order("inicio_at");
  if (!todos) qc = qc.or(`usuario_id.eq.${ses.usuarioId},usuario_id.is.null`);
  const [tRes, usuarios, leadsNuevos, msgNuevos, frios, hechasHoy, citasRes] = await Promise.all([
    q,
    listUsuarios(db),
    db.from("leads").select("id", { count: "exact", head: true }).eq("estado", "nuevo"),
    db.from("mensajes").select("id", { count: "exact", head: true }).eq("estado", "nuevo"),
    db.from("contactos").select("id,nombre,tipo,ultima_actividad_at").lt("ultima_actividad_at", hace14)
      .in("tipo", ["propietario", "comprador", "inversor"]).order("ultima_actividad_at", { ascending: false }).limit(8),
    db.from("tareas").select("id", { count: "exact", head: true }).gte("hecha_at", inicioDia(0)),
    qc,
  ]);
  const citas = (citasRes.data ?? []) as Cita[];
  // Pisos publicados en las últimas 2 semanas que encajan con compradores y aún no se les han enviado.
  const hace14d = desdeAhora(-14 * 86_400_000);
  const nuevos = (await pisosEnVenta(db)).filter((p) => p.publicado_at && p.publicado_at >= hace14d);
  const nuevosCruces = nuevos.length ? (await cruces(db, { pisos: nuevos }).catch(() => [])).slice(0, 15) : [];
  const tareas = (tRes.data ?? []) as Tarea[];
  const ahora = desdeAhora(0);
  const vencidas = tareas.filter((t) => t.vence_at < ahora);
  const deHoy = tareas.filter((t) => t.vence_at >= ahora && t.vence_at < manana);
  const proximas = tareas.filter((t) => t.vence_at >= manana);

  // Nombres de los contactos de las tareas.
  const ids = [...new Set([...tareas, ...citas].map((t) => t.contacto_id).filter(Boolean))] as string[];
  const { data: cs } = ids.length ? await db.from("contactos").select("id,nombre").in("id", ids) : { data: [] };
  const contactos = Object.fromEntries((cs ?? []).map((c) => [c.id, c.nombre]));
  const nombres = Object.fromEntries(usuarios.map((u) => [u.id, u.nombre]));
  const enUnaHora = isoToMadridLocal(desdeAhora(3_600_000));

  return (
    <main className="panel">
      <PanelNav active="/panel/hoy" />
      <h1>Hola, {ses.nombre.split(" ")[0]} <small>· {new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(new Date())}</small></h1>

      {tRes.error && <p className="panel-error">{avisoSQL(tRes.error.code)}</p>}

      <div className="crm-kpis">
        <div className={vencidas.length ? "bad" : ""}><b>{vencidas.length}</b><span>vencidas</span></div>
        <div><b>{deHoy.length}</b><span>tareas para hoy</span></div>
        <Link href="/panel/agenda"><b>{citas.filter((c) => c.estado === "pendiente").length}</b><span>citas hoy</span></Link>
        <Link href="/panel?estado=nuevo"><b>{leadsNuevos.count ?? 0}</b><span>propietarios sin llamar</span></Link>
        <Link href="/panel/mensajes?estado=nuevo"><b>{msgNuevos.count ?? 0}</b><span>mensajes sin responder</span></Link>
        <div className="good"><b>{hechasHoy.count ?? 0}</b><span>hechas hoy</span></div>
      </div>

      {ses.usuarioId && (
        <nav className="panel-tabs" aria-label="Ver tareas de">
          <Link href="/panel/hoy" className={!todos ? "on" : ""}>Mis tareas</Link>
          <Link href="/panel/hoy?ver=todos" className={todos ? "on" : ""}>Todo el equipo</Link>
        </nav>
      )}

      {citas.length > 0 && (<><h2 className="pf-h">Citas de hoy</h2><CitaList citas={citas} nombres={nombres} contactos={contactos} conDia={false} /></>)}

      <section className="crm-box">
        <h2 className="pf-h">Nueva tarea</h2>
        <TareaForm usuarios={usuarios} defaultVence={enUnaHora} yoId={ses.usuarioId} />
      </section>

      {vencidas.length > 0 && (<><h2 className="pf-h crm-late">Vencidas</h2><TareaList tareas={vencidas} nombres={nombres} contactos={contactos} /></>)}
      <h2 className="pf-h">Hoy</h2>
      <TareaList tareas={deHoy} nombres={nombres} contactos={contactos} vacio="Nada más para hoy 🎉" />
      <h2 className="pf-h">Próximos 7 días</h2>
      <TareaList tareas={proximas} nombres={nombres} contactos={contactos} vacio="Sin tareas programadas." />

      {nuevosCruces.length > 0 && (
        <>
          <h2 className="pf-h">Pisos nuevos para tus compradores <small className="pf-help">encajan con lo que buscan y aún no se los has enviado</small></h2>
          <ul className="crm-matches">
            {nuevosCruces.map(({ comprador: c, piso: p, e }) => {
              const tel = telLocal(c.telefono);
              return (
                <li key={`${c.id}-${p.id}`}>
                  <span className="crm-score big">{e.puntos}%</span>
                  <div>
                    <Link href={`/panel/contactos/${c.id}`}><b>{c.nombre}</b></Link> ← <Link href={`/panel/pisos/${p.id}`}>{p.titulo}</Link>
                    <p className="crm-t-meta">{p.municipio} · {p.precio ? euros(p.precio) : "consultar"} · {e.motivos.join(" · ")}</p>
                  </div>
                  <EnviarPiso contactoId={c.id} pisoId={p.id} href={tel ? waLink(tel, textoWhatsApp(c.nombre, p, `${siteUrl()}/pisos/${p.slug}`)) : null} />
                </li>
              );
            })}
          </ul>
        </>
      )}

      {(frios.data ?? []).length > 0 && (
        <>
          <h2 className="pf-h">Se están enfriando <small className="pf-help">sin noticias desde hace más de 2 semanas</small></h2>
          <ul className="crm-mini">
            {(frios.data ?? []).map((c) => (
              <li key={c.id}><Link href={`/panel/contactos/${c.id}`}>{c.nombre}</Link> <span>{c.tipo} · {hace(c.ultima_actividad_at)}</span></li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
