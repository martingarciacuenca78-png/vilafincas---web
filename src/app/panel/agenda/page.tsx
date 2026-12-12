import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import {
  CITA_COLS, TIPOS_CITA, avisoSQL, desdeAhora, diaLocal, horaMadrid, isoToMadridLocal, listUsuarios, lunesDe, madridToISO, sumaDias, type Cita,
} from "@/lib/crm";
import { siteUrl } from "@/lib/email";
import PanelNav from "../PanelNav";
import CitaList from "../CitaList";
import { CitaForm } from "../crm-ui";
import { nuevoEnlaceCalendario } from "../crm-actions";

export const metadata: Metadata = { title: "Agenda · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const fmtDia = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function Agenda({ searchParams }: PageProps<"/panel/agenda">) {
  const ses = await requireSession();
  const sp = await searchParams;
  const hoy = diaLocal(desdeAhora(0));
  const lunes = lunesDe(typeof sp.semana === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? sp.semana : hoy);
  const mias = sp.ver === "mias" && !!ses.usuarioId;
  const db = supabaseAdmin();

  let q = db.from("citas").select(CITA_COLS).gte("inicio_at", madridToISO(`${lunes}T00:00`)!).lt("inicio_at", madridToISO(`${sumaDias(lunes, 7)}T00:00`)!)
    .neq("estado", "cancelada").order("inicio_at").limit(500);
  if (mias) q = q.eq("usuario_id", ses.usuarioId!);
  const [cRes, usuarios, contactosRes, pisosRes, yo] = await Promise.all([
    q,
    listUsuarios(db),
    db.from("contactos").select("id,nombre,telefono").order("ultima_actividad_at", { ascending: false }).limit(1000),
    db.from("pisos").select("id,titulo,ref").neq("estado", "vendido").order("created_at", { ascending: false }).limit(200),
    ses.usuarioId ? db.from("usuarios").select("cal_token").eq("id", ses.usuarioId).single() : Promise.resolve({ data: null }),
  ]);
  const citas = (cRes.data ?? []) as Cita[];
  const nombres = Object.fromEntries(usuarios.map((u) => [u.id, u.nombre]));
  const listaContactos = contactosRes.data ?? [];
  const contactos = Object.fromEntries(listaContactos.map((c) => [c.id, c.nombre]));
  const listaPisos = (pisosRes.data ?? []).map((p) => ({ id: p.id as string, titulo: `${p.ref ? `${p.ref} · ` : ""}${p.titulo}` }));
  const pisos = Object.fromEntries(listaPisos.map((p) => [p.id, p.titulo]));
  const dias = Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i));
  const token = (yo.data as { cal_token?: string } | null)?.cal_token;
  const feed = token ? `${siteUrl()}/api/calendario?t=${token}` : null;
  const enUnaHora = isoToMadridLocal(desdeAhora(3_600_000)).slice(0, 14) + "00";
  const link = (semana: string) => `/panel/agenda?semana=${semana}${mias ? "&ver=mias" : ""}`;

  return (
    <main className="panel">
      <PanelNav active="/panel/agenda" />
      <div className="crm-head">
        <h1>Agenda <small>· semana del {fmtDia.format(new Date(`${lunes}T12:00:00Z`))}</small></h1>
        <nav className="crm-weeknav">
          <Link href={link(sumaDias(lunes, -7))} className="panel-link">← Anterior</Link>
          <Link href={link(hoy)} className="panel-link">Hoy</Link>
          <Link href={link(sumaDias(lunes, 7))} className="panel-link">Siguiente →</Link>
        </nav>
      </div>
      {ses.usuarioId && (
        <nav className="panel-tabs" aria-label="Ver citas de">
          <Link href={`/panel/agenda?semana=${lunes}`} className={!mias ? "on" : ""}>Todo el equipo</Link>
          <Link href={`/panel/agenda?semana=${lunes}&ver=mias`} className={mias ? "on" : ""}>Solo las mías</Link>
        </nav>
      )}
      {cRes.error && <p className="panel-error">{avisoSQL(cRes.error.code)}</p>}

      <div className="crm-week">
        {dias.map((d, i) => {
          const delDia = citas.filter((c) => diaLocal(c.inicio_at) === d);
          return (
            <section key={d} className={d === hoy ? "hoy" : ""}>
              <h2>{DIAS[i]} <span>{fmtDia.format(new Date(`${d}T12:00:00Z`))}</span></h2>
              {delDia.map((c) => (
                <a key={c.id} href={`#cita-${c.id}`} className={`crm-wk-item cita-${c.tipo} est-${c.estado}`}>
                  <b>{horaMadrid.format(new Date(c.inicio_at))}</b> {TIPOS_CITA[c.tipo].icon} {c.contacto_id && contactos[c.contacto_id] ? contactos[c.contacto_id] : c.titulo}
                </a>
              ))}
            </section>
          );
        })}
      </div>

      <details className="crm-box crm-det">
        <summary><h2 className="pf-h">+ Nueva cita</h2></summary>
        <CitaForm contactos={listaContactos} pisos={listaPisos} usuarios={usuarios} yoId={ses.usuarioId} defaultInicio={enUnaHora} />
      </details>

      <h2 className="pf-h">Citas de la semana</h2>
      {dias.map((d, i) => {
        const delDia = citas.filter((c) => diaLocal(c.inicio_at) === d);
        if (delDia.length === 0) return null;
        return (
          <div key={d} className="crm-dia">
            <h3>{DIAS[i]} {fmtDia.format(new Date(`${d}T12:00:00Z`))}{d === hoy ? " · hoy" : ""}</h3>
            <div>{delDia.map((c) => <div key={c.id} id={`cita-${c.id}`}><CitaList citas={[c]} nombres={nombres} contactos={contactos} pisos={pisos} conDia={false} /></div>)}</div>
          </div>
        );
      })}
      {!cRes.error && citas.length === 0 && <p className="panel-empty">No hay citas esta semana.</p>}

      {feed && (
        <section className="crm-box">
          <h2 className="pf-h">📅 Ver mis citas en el móvil</h2>
          <p className="pf-help">Tus citas aparecerán solas en el calendario del móvil (se actualiza cada pocas horas). Es un enlace privado: no lo compartas.</p>
          <ul className="crm-mini">
            <li><b>iPhone:</b> <a href={feed.replace(/^https?:/, "webcal:")}>toca aquí para suscribirte</a></li>
            <li><b>Google Calendar:</b> en el ordenador, «Otros calendarios» → «+» → «Desde URL» y pega: <code className="crm-code">{feed}</code></li>
          </ul>
          <form action={nuevoEnlaceCalendario}><button className="panel-link">Cambiar el enlace (el anterior deja de funcionar)</button></form>
        </section>
      )}
    </main>
  );
}
