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
import { ActividadForm, BusquedaForm, CitaForm, ContactoForm, EnviarPiso, EtapaSelect, RelacionSelect, TareaForm, VincularPiso } from "../../crm-ui";
import { BUSCA_COLS, encaje, textoWhatsApp, waLink, type Busqueda, type PisoCruce, type Relacion } from "@/lib/cruce";
import { pisosEnVenta } from "@/lib/cruce-data";
import { siteUrl } from "@/lib/email";
import { ZONAS } from "@/lib/site";
import { quitarRelacion } from "../../crm-actions";
import DocList from "../../DocList";
import { DocumentoForm, EnviarPlantilla } from "../../extras-ui";
import type { Documento, Plantilla } from "@/lib/extras";
import { borrarActividad, borrarContacto } from "../../crm-actions";
import { ApuntarRecomendacion, InvitarReferidos } from "../../referidos-ui";
import { ESTADOS_RECOMPENSA, enlaceReferido, getAjustes, textoInvitacion, type EstadoRecompensa } from "@/lib/referidos";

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

  const [acts, tareas, leads, msgs, usuarios, pisos, citasRes, buscaRes, relRes, enVenta, plantRes, docsRes] = await Promise.all([
    db.from("actividades").select("*").eq("contacto_id", id).order("created_at", { ascending: false }).limit(300),
    db.from("tareas").select(TAREA_COLS).eq("contacto_id", id).order("vence_at").limit(200),
    db.from("leads").select("id,created_at,tipo,municipio,cp,plazo,anunciada,puntuacion,estado,notas").eq("contacto_id", id).order("created_at", { ascending: false }),
    db.from("mensajes").select("id,created_at,mensaje,motivo,piso_id,piso_titulo,estado").eq("contacto_id", id).order("created_at", { ascending: false }),
    listUsuarios(db, false),
    db.from("pisos").select("id,titulo,ref,estado").neq("estado", "vendido").order("created_at", { ascending: false }).limit(200),
    db.from("citas").select(CITA_COLS).eq("contacto_id", id).order("inicio_at", { ascending: false }).limit(100),
    db.from("contactos").select(BUSCA_COLS).eq("id", id).single(),
    db.from("contacto_pisos").select("id,piso_id,relacion,updated_at").eq("contacto_id", id).order("updated_at", { ascending: false }),
    pisosEnVenta(db),
    db.from("plantillas").select("*").order("orden").order("nombre"),
    db.from("documentos").select("id,created_at,nombre,tipo,tamano,subido_por").eq("contacto_id", id).order("created_at", { ascending: false }),
  ]);
  // Programa de referidos: su enlace, quién le recomendó y a quién ha recomendado.
  const [recRes, refPorRes, ajustesRef] = await Promise.all([
    db.from("recomendadores").select("id,codigo,activo,invitado_at").eq("contacto_id", id).maybeSingle(),
    db.from("referidos").select("id,recompensa_estado,recomendadores(contacto_id,contactos(nombre))").eq("contacto_id", id).maybeSingle(),
    getAjustes(db),
  ]);
  const miRec = recRes.data as { id: string; codigo: string; activo: boolean; invitado_at: string | null } | null;
  const { data: misRefs } = miRec
    ? await db.from("referidos").select("id,contacto_id,recompensa_estado,contactos(nombre)").eq("recomendador_id", miRec.id).order("created_at", { ascending: false })
    : { data: [] };
  const refPor = refPorRes.data as unknown as { id: string; recompensa_estado: EstadoRecompensa; recomendadores: { contacto_id: string; contactos: { nombre: string } | null } | null } | null;
  const referidosOk = !recRes.error;
  const contactosLista = referidosOk && !refPor ? (await db.from("contactos").select("id,nombre").order("nombre").limit(3000)).data ?? [] : [];
  const busqueda = buscaRes.error ? null : (buscaRes.data as Busqueda);
  const relaciones = (relRes.data ?? []) as { id: string; piso_id: string; relacion: Relacion; updated_at: string }[];
  const relDe = new Map(relaciones.map((r) => [r.piso_id, r.relacion]));
  const esComprador = contacto.tipo !== "propietario";
  const encajan = busqueda && esComprador
    ? enVenta.map((p) => ({ p, e: encaje(p, busqueda) })).filter((x) => x.e.encaja && relDe.get(x.p.id) !== "descartado").sort((a, b) => b.e.puntos - a.e.puntos).slice(0, 12)
    : [];
  const sinFiltros = busqueda && !busqueda.busca_municipios.length && !busqueda.busca_tipos.length && !busqueda.busca_precio_max;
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
          {contacto.tipo === "propietario" && <Link className="btn ghost" href={`/panel/contactos/${id}/dossier`}>📑 Dossier de captación</Link>}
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

          {!plantRes.error && (
            <details className="crm-box crm-det">
              <summary><h2 className="pf-h">Enviar mensaje con plantilla</h2></summary>
              <EnviarPlantilla contactoId={id} plantillas={(plantRes.data ?? []) as Plantilla[]} telefono={contacto.telefono} email={contacto.email}
                vars={{
                  nombre: contacto.nombre.split(" ")[0], agente: ses.usuarioId ? ses.nombre.split(" ")[0] : "",
                  fecha: proximas[0] ? fechaHora.format(new Date(proximas[0].inicio_at)) : "",
                  piso: proximas[0]?.piso_id ? tituloPiso[proximas[0].piso_id] ?? "" : "",
                }}
                pisos={enVenta.map((p) => ({ id: p.id, titulo: p.titulo, precio: p.precio ? euros(p.precio) : "precio a consultar", enlace: `${siteUrl()}/pisos/${p.slug}` }))} />
              <p className="pf-help"><a href="/panel/plantillas">Editar plantillas</a></p>
            </details>
          )}

          {esComprador && busqueda && (
            <div className="crm-box">
              <h2 className="pf-h">Pisos que le encajan <small className="pf-help">{busqueda.busca_activa ? `${encajan.length} de ${enVenta.length} en venta` : "activa la búsqueda para cruzar"}</small></h2>
              {busqueda.busca_activa && sinFiltros && <p className="pf-help">Pon al menos zona, tipo o precio máximo para que el cruce tenga sentido.</p>}
              {busqueda.busca_activa && !sinFiltros && encajan.length === 0 && <p className="panel-empty">Ahora mismo ningún piso en venta encaja. Te avisaremos en «Hoy» cuando entre uno.</p>}
              <ul className="crm-matches">
                {busqueda.busca_activa && !sinFiltros && encajan.map(({ p, e }) => (
                  <li key={p.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del panel */}
                    {p.fotos[0] ? <img src={p.fotos[0]} alt="" /> : <span className="crm-noimg">🏠</span>}
                    <div>
                      <Link href={`/panel/pisos/${p.id}`}><b>{p.titulo}</b></Link>
                      <p className="crm-t-meta">{p.barrio ? `${p.barrio}, ` : ""}{p.municipio} · {p.precio ? euros(p.precio) : "consultar"}{p.habitaciones ? ` · ${p.habitaciones} hab.` : ""}{p.m2 ? ` · ${p.m2} m²` : ""}</p>
                      <p className="crm-t-meta"><span className="crm-score">{e.puntos}%</span> {e.motivos.join(" · ")}{e.fallos.length ? ` · ⚠️ ${e.fallos.join(", ")}` : ""}</p>
                    </div>
                    <EnviarPiso contactoId={id} pisoId={p.id} enviado={relDe.has(p.id) && relDe.get(p.id) !== "interesado"}
                      href={tel ? waLink(tel, textoWhatsApp(contacto.nombre, p as PisoCruce, `${siteUrl()}/pisos/${p.slug}`)) : null} />
                  </li>
                ))}
              </ul>
              <details className="crm-det" open={!busqueda.busca_activa}>
                <summary>Qué busca</summary>
                <BusquedaForm id={id} b={busqueda} zonas={ZONAS} />
              </details>
            </div>
          )}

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

          {!buscaRes.error && (
            <div className="crm-box">
              <h2 className="pf-h">Pisos vinculados</h2>
              {relaciones.length === 0 && <p className="panel-empty">{esComprador ? "Ninguno todavía." : "Vincula aquí el piso que vende."}</p>}
              <ul className="crm-mini">
                {relaciones.map((r) => (
                  <li key={r.id} className="crm-rel">
                    <Link href={`/panel/pisos/${r.piso_id}`}>{tituloPiso[r.piso_id] ?? "Piso (vendido)"}</Link>
                    <RelacionSelect contactoId={id} pisoId={r.piso_id} relacion={r.relacion} />
                    <form action={quitarRelacion}><input type="hidden" name="id" value={r.id} /><button className="panel-link danger" aria-label="Quitar">✕</button></form>
                  </li>
                ))}
              </ul>
              <VincularPiso contactoId={id} pisos={listaPisos.filter((p) => !relDe.has(p.id))} porDefecto={esComprador ? "interesado" : "propietario"} />
            </div>
          )}

          {!docsRes.error && (
            <div className="crm-box">
              <h2 className="pf-h">Documentos</h2>
              <DocList docs={(docsRes.data ?? []) as Documento[]} />
              <DocumentoForm contactoId={id} />
            </div>
          )}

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

          {referidosOk && (
            <div className="crm-box">
              <h2 className="pf-h">🤝 Programa de referidos</h2>
              {refPor?.recomendadores && (
                <p className="crm-t-meta">Llegó recomendado por <Link href={`/panel/contactos/${refPor.recomendadores.contacto_id}`}><b>{refPor.recomendadores.contactos?.nombre}</b></Link> · recompensa: {ESTADOS_RECOMPENSA[refPor.recompensa_estado]}</p>
              )}
              {(misRefs ?? []).length > 0 && (
                <>
                  <p className="crm-t-meta">Nos ha recomendado a:</p>
                  <ul className="crm-mini">
                    {(misRefs ?? []).map((r) => (
                      <li key={r.id}><Link href={`/panel/contactos/${r.contacto_id}`}>{(r.contactos as unknown as { nombre: string } | null)?.nombre}</Link> · {ESTADOS_RECOMPENSA[r.recompensa_estado as EstadoRecompensa]}</li>
                    ))}
                  </ul>
                </>
              )}
              {miRec?.invitado_at && <p className="crm-t-meta">Invitado el {fechaHora.format(new Date(miRec.invitado_at))}{miRec.activo ? "" : " · enlace pausado"}</p>}
              <InvitarReferidos contactoId={id} telefono={contacto.telefono}
                inicial={miRec ? { enlace: enlaceReferido(miRec.codigo), texto: textoInvitacion(ajustesRef, contacto.nombre, miRec.codigo) } : null} />
              {!refPor && (
                <details className="crm-det" style={{ marginTop: 10 }}>
                  <summary className="pf-help">¿Le recomendó alguien? Apúntalo</summary>
                  <ApuntarRecomendacion contactos={contactosLista} referidoId={id} />
                </details>
              )}
              <p className="pf-help"><a href="/panel/referidos">Ver todos los referidos</a></p>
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
