import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ESTADO_LABEL, requireSession, supabaseAdmin, type Estado } from "@/lib/admin";
import {
  CITA_COLS, CONTACTO_COLS, TAREA_COLS, TIPOS_ACT, TIPOS_CONTACTO, desdeAhora, embudoDe, etapasDe, euros, fechaHora, hace, isoToMadridLocal,
  listUsuarios, telLocal, type Actividad, type Cita, type Contacto, type Tarea,
} from "@/lib/crm";
import { MOTIVOS, type Motivo } from "@/lib/mensaje";
import PanelNav from "../../PanelNav";
import TareaList from "../../TareaList";
import CitaList from "../../CitaList";
import LeadEditor from "../../LeadEditor";
import { ActividadForm, CitaForm, ContactoForm, EtapaSelect, TareaForm } from "../../crm-ui";
import { borrarActividad, borrarContacto } from "../../crm-actions";

export const metadata: Metadata = { title: "Ficha · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

type Lead = { id: string; created_at: string; tipo: string; municipio: string; cp: string; plazo: string; anunciada: string; puntuacion: number; estado: Estado; notas: string | null };
type Msg = { id: string; created_at: string; mensaje: string | null; motivo: Motivo; piso_id: string | null; piso_titulo: string | null; estado: string };

export default async function Ficha({ params }: PageProps<"/panel/contactos/[id]">) {
  const ses = await requireSession();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = supabaseAdmin();
  const { data: c } = await db.from("contactos").select(CONTACTO_COLS).eq("id", id).maybeSingle();
  if (!c) notFound();
  const contacto = c as Contacto;

  const [acts, tareas, leads, msgs, usuarios, pisos, citasRes] = await Promise.all([
    db.from("actividades").select("*").eq("contacto_id", id).order("created_at", { ascending: false }).limit(300),
    db.from("tareas").select(TAREA_COLS).eq("contacto_id", id).order("vence_at").limit(200),
    db.from("leads").select("id,created_at,tipo,municipio,cp,plazo,anunciada,puntuacion,estado,notas").eq("contacto_id", id).order("created_at", { ascending: false }),
    db.from("mensajes").select("id,created_at,mensaje,motivo,piso_id,piso_titulo,estado").eq("contacto_id", id).order("created_at", { ascending: false }),
    listUsuarios(db, false),
    db.from("pisos").select("id,titulo,ref,estado").neq("estado", "vendido").order("created_at", { ascending: false }).limit(200),
    db.from("citas").select(CITA_COLS).eq("contacto_id", id).order("inicio_at", { ascending: false }).limit(100),
  ]);
  const citas = (citasRes.data ?? []) as Cita[];
  const ahoraIso = desdeAhora(0);
  const proximas = citas.filter((c) => c.inicio_at >= ahoraIso || c.estado === "pendiente").reverse();
  const pasadas = citas.filter((c) => !(c.inicio_at >= ahoraIso || c.estado === "pendiente"));
  const historial = (acts.data ?? []) as Actividad[];
  const ts = (tareas.data ?? []) as Tarea[];
  const pendientes = ts.filter((t) => !t.hecha_at), hechas = ts.filter((t) => t.hecha_at).reverse();
  const nombres = Object.fromEntries(usuarios.map((u) => [u.id, u.nombre]));
  const activos = usuarios.filter((u) => u.activo);
  const listaPisos = (pisos.data ?? []).map((p) => ({ id: p.id as string, titulo: `${p.ref ? `${p.ref} · ` : ""}${p.titulo}` }));
  const tituloPiso = Object.fromEntries(listaPisos.map((p) => [p.id, p.titulo]));

  const tel = telLocal(contacto.telefono);
  const telHref = tel ? (tel.startsWith("+") ? tel : `+34${tel}`) : null;
  const manana = `${isoToMadridLocal(desdeAhora(86_400_000)).slice(0, 10)}T10:00`; // mañana a las 10:00

  return (
    <main className="panel">
      <PanelNav active="/panel/contactos" />
      <p><Link href="/panel/contactos" className="panel-link">← Contactos</Link></p>

      <header className="crm-ficha-head">
        <div>
          <span className={`crm-tipo t-${contacto.tipo}`}>{TIPOS_CONTACTO[contacto.tipo]}</span>
          <h1>{contacto.nombre}</h1>
          <p className="pl-meta">
            En el CRM desde {fechaHora.format(new Date(contacto.created_at))} · origen: {contacto.origen ?? "—"} · última actividad {hace(contacto.ultima_actividad_at)}
            {contacto.asignado_a && nombres[contacto.asignado_a] ? ` · lo lleva 👤 ${nombres[contacto.asignado_a]}` : " · sin asignar"}
          </p>
          <div className="crm-etapa-row">
            <EtapaSelect id={id} etapa={contacto.etapa} etapas={etapasDe(embudoDe(contacto.tipo))} />
            {contacto.valor_estimado != null && <span className="crm-card-val">{euros(contacto.valor_estimado)}</span>}
          </div>
          {contacto.etiquetas.length > 0 && (
            <p className="crm-li-tags">{contacto.etiquetas.map((e) => <Link key={e} href={`/panel/contactos?etiqueta=${encodeURIComponent(e)}`}>#{e}</Link>)}</p>
          )}
        </div>
        <div className="crm-quick">
          {telHref && <a className="btn" href={`tel:${telHref}`}>📞 Llamar</a>}
          {telHref && <a className="btn ghost" href={`https://wa.me/${telHref.slice(1)}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
          {contacto.email && <a className="btn ghost" href={`mailto:${contacto.email}`}>✉️ Email</a>}
        </div>
      </header>
      <p className="crm-datos">{tel && <span>📞 {tel}</span>}{contacto.email && <span>✉️ {contacto.email}</span>}</p>
      {contacto.notas && <p className="crm-notas">📌 {contacto.notas}</p>}

      <div className="crm-cols">
        <section>
          <div className="crm-box">
            <h2 className="pf-h">Apuntar</h2>
            <ActividadForm contactoId={id} pisos={listaPisos} />
          </div>

          <h2 className="pf-h">Historial <small className="pf-help">{historial.length} entradas</small></h2>
          {acts.error && <p className="panel-error">No se ha podido cargar el historial ({acts.error.code}).</p>}
          <ol className="crm-timeline">
            {historial.map((a) => {
              const puedeBorrar = a.tipo !== "sistema" && (ses.rol === "admin" || a.usuario_id === ses.usuarioId);
              return (
                <li key={a.id} className={`act-${a.tipo}`}>
                  <span className="crm-tl-icon" aria-hidden>{TIPOS_ACT[a.tipo]?.icon ?? "•"}</span>
                  <div>
                    <p className="crm-tl-meta">
                      <b>{TIPOS_ACT[a.tipo]?.label ?? a.tipo}</b>{a.resultado && <span className="crm-res">{a.resultado}</span>}
                      {" · "}{fechaHora.format(new Date(a.created_at))}{a.autor ? ` · ${a.autor}` : ""}
                      {a.piso_id && tituloPiso[a.piso_id] && <> · 🏠 <Link href={`/panel/pisos/${a.piso_id}`}>{tituloPiso[a.piso_id]}</Link></>}
                    </p>
                    {a.texto && <p className="crm-tl-text">{a.texto}</p>}
                  </div>
                  {puedeBorrar && (
                    <form action={borrarActividad}><input type="hidden" name="id" value={a.id} /><button className="panel-link danger" aria-label="Borrar entrada">✕</button></form>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <aside>
          <div className="crm-box">
            <h2 className="pf-h">Tareas y recordatorios</h2>
            <TareaList tareas={pendientes} nombres={nombres} vacio="Ninguna pendiente." />
            <TareaForm contactoId={id} usuarios={activos} defaultVence={manana} yoId={contacto.asignado_a ?? ses.usuarioId} />
            {hechas.length > 0 && (
              <details className="crm-det"><summary>{hechas.length} hecha{hechas.length > 1 ? "s" : ""}</summary><TareaList tareas={hechas} nombres={nombres} /></details>
            )}
          </div>

          <div className="crm-box">
            <h2 className="pf-h">Citas y visitas</h2>
            <CitaList citas={proximas} nombres={nombres} pisos={tituloPiso} vacio="Ninguna programada." />
            <details className="crm-det">
              <summary className="panel-link">+ Programar cita</summary>
              <CitaForm contactoFijo={id} pisos={listaPisos} usuarios={activos} yoId={contacto.asignado_a ?? ses.usuarioId} defaultInicio={manana} />
            </details>
            {pasadas.length > 0 && (
              <details className="crm-det"><summary>{pasadas.length} anterior{pasadas.length > 1 ? "es" : ""}</summary><CitaList citas={pasadas} nombres={nombres} pisos={tituloPiso} /></details>
            )}
          </div>

          {(leads.data ?? []).map((l: Lead) => (
            <div key={l.id} className="crm-box">
              <h2 className="pf-h">Quiere vender <small className="pf-help">{ESTADO_LABEL[l.estado]} · puntuación {l.puntuacion}</small></h2>
              <dl className="pl-data">
                <div><dt>Vivienda</dt><dd>{l.tipo}</dd></div>
                <div><dt>Zona</dt><dd>{l.municipio} ({l.cp})</dd></div>
                <div><dt>Plazo</dt><dd>{l.plazo}</dd></div>
                <div><dt>¿Anunciada?</dt><dd>{l.anunciada}</dd></div>
              </dl>
              <LeadEditor id={l.id} estado={l.estado} notas={l.notas ?? ""} />
            </div>
          ))}

          {(msgs.data ?? []).length > 0 && (
            <div className="crm-box">
              <h2 className="pf-h">Mensajes desde la web</h2>
              <ul className="crm-mini">
                {(msgs.data ?? []).map((m: Msg) => (
                  <li key={m.id}>
                    <span>{fechaHora.format(new Date(m.created_at))} · {MOTIVOS[m.motivo] ?? m.motivo} · {m.estado}</span>
                    {m.piso_titulo && <p>🏠 {m.piso_id ? <Link href={`/panel/pisos/${m.piso_id}`}>{m.piso_titulo}</Link> : m.piso_titulo}</p>}
                    {m.mensaje && <p className="msg-text">{m.mensaje}</p>}
                  </li>
                ))}
              </ul>
              <Link href="/panel/mensajes" className="panel-link">Ir a Mensajes →</Link>
            </div>
          )}

          <details className="crm-box crm-det">
            <summary><h2 className="pf-h">Editar datos</h2></summary>
            <ContactoForm c={contacto} usuarios={activos} />
            {ses.rol === "admin" && (
              <form action={borrarContacto} className="pf-delete">
                <input type="hidden" name="id" value={id} />
                <button className="panel-link danger">Borrar contacto y todo su historial</button>
              </form>
            )}
          </details>
        </aside>
      </div>
    </main>
  );
}
