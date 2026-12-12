"use client";

import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  actualizarContacto, cambiarMiPassword, crearCita, crearContacto, crearTarea, crearUsuario, editarUsuario, guardarBusqueda, moverEtapa,
  registrarActividad, relacionPiso, type Res,
} from "./crm-actions";
import { RELACIONES, type Busqueda } from "@/lib/cruce";
import { EXTRAS, TIPOS_PISO } from "@/lib/pisos";
import { RESULTADOS, TIPOS_ACT, TIPOS_ACT_MANUAL, TIPOS_CITA, TIPOS_CONTACTO, type Contacto, type Usuario } from "@/lib/crm";

function Estado({ r }: { r: Res }) {
  if (!r) return null;
  return r.error ? <p className="panel-error" role="alert">{r.error}</p> : <span className="crm-ok" role="status">{r.ok}</span>;
}

/** Vacía el formulario cuando la acción sale bien. */
function useResetOnOk(r: Res) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (r?.ok) ref.current?.reset(); }, [r]);
  return ref;
}

function SelectUsuario({ usuarios, name = "asignado_a", value, vacio = "Sin asignar" }: { usuarios: Usuario[]; name?: string; value?: string | null; vacio?: string }) {
  return (
    <select name={name} defaultValue={value ?? ""}>
      <option value="">{vacio}</option>
      {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
    </select>
  );
}

/* ---------- Ficha: datos del contacto ---------- */
export function ContactoForm({ c, usuarios }: { c?: Contacto; usuarios: Usuario[] }) {
  const [r, action, pending] = useActionState(c ? actualizarContacto : crearContacto, null);
  return (
    <form action={action} className="pf-grid crm-form">
      {c && <input type="hidden" name="id" value={c.id} />}
      <label className="span2">Nombre<input name="nombre" defaultValue={c?.nombre} required maxLength={120} /></label>
      <label>Tipo
        <select name="tipo" defaultValue={c?.tipo ?? "comprador"}>
          {Object.entries(TIPOS_CONTACTO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label>Teléfono<input name="telefono" type="tel" defaultValue={c?.telefono ?? ""} placeholder="612 345 678" /></label>
      <label>Email<input name="email" type="email" defaultValue={c?.email ?? ""} /></label>
      <label>Lo lleva<SelectUsuario usuarios={usuarios} value={c?.asignado_a} /></label>
      <label>Valor estimado (€) <span className="pf-help">precio o comisión prevista</span>
        <input name="valor_estimado" inputMode="numeric" defaultValue={c?.valor_estimado ?? ""} placeholder="250000" />
      </label>
      <label className="span3">Etiquetas <span className="pf-help">separadas por comas: urgente, herencia, inversor…</span>
        <input name="etiquetas" defaultValue={c?.etiquetas.join(", ")} />
      </label>
      <label className="span3">Notas fijas <span className="pf-help">lo importante que todo el equipo debe saber</span>
        <textarea name="notas" rows={3} defaultValue={c?.notas ?? ""} />
      </label>
      {!c && <input type="hidden" name="origen" value="manual" />}
      <div className="span3 pl-save">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : c ? "Guardar cambios" : "Crear contacto"}</button>
        <Estado r={r} />
      </div>
    </form>
  );
}

/* ---------- Ficha: apuntar llamada, WhatsApp, visita… ---------- */
export function ActividadForm({ contactoId, pisos }: { contactoId: string; pisos: { id: string; titulo: string }[] }) {
  const [r, action, pending] = useActionState(registrarActividad, null);
  const ref = useResetOnOk(r);
  const [tipo, setTipo] = useState<string>("llamada");
  return (
    <form action={action} ref={ref} className="crm-act-form">
      <input type="hidden" name="contacto_id" value={contactoId} />
      <div className="crm-chips" role="radiogroup" aria-label="Tipo">
        {TIPOS_ACT_MANUAL.map((t) => (
          <label key={t} className={tipo === t ? "on" : ""}>
            <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
            {TIPOS_ACT[t].icon} {TIPOS_ACT[t].label}
          </label>
        ))}
      </div>
      <div className="crm-act-row">
        {tipo !== "nota" && (
          <select name="resultado" defaultValue="" aria-label="Resultado">
            <option value="">Resultado…</option>
            {RESULTADOS.map((x) => <option key={x}>{x}</option>)}
          </select>
        )}
        {pisos.length > 0 && (
          <select name="piso_id" defaultValue="" aria-label="Piso">
            <option value="">Sin piso</option>
            {pisos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </select>
        )}
        <select name="seguimiento" defaultValue="0" aria-label="Recordatorio">
          <option value="0">Sin recordatorio</option>
          <option value="1">Recordar mañana</option>
          <option value="2">Recordar en 2 días</option>
          <option value="7">Recordar en 1 semana</option>
          <option value="14">Recordar en 2 semanas</option>
          <option value="30">Recordar en 1 mes</option>
        </select>
      </div>
      <textarea name="texto" rows={2} placeholder="¿Qué ha pasado? Ej.: Le interesa vender en primavera, quiere saber cuánto vale…" maxLength={5000} />
      <div className="pl-save">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Apuntar"}</button>
        <Estado r={r} />
      </div>
    </form>
  );
}

/* ---------- Nueva tarea / recordatorio ---------- */
export function TareaForm({ contactoId, usuarios, defaultVence, yoId }: { contactoId?: string; usuarios: Usuario[]; defaultVence: string; yoId: string | null }) {
  const [r, action, pending] = useActionState(crearTarea, null);
  const ref = useResetOnOk(r);
  return (
    <form action={action} ref={ref} className="crm-tarea-form">
      {contactoId && <input type="hidden" name="contacto_id" value={contactoId} />}
      <input name="titulo" placeholder={contactoId ? "Ej.: Enviarle la valoración" : "Ej.: Llamar al notario"} required maxLength={200} aria-label="Tarea" />
      <input name="vence" type="datetime-local" defaultValue={defaultVence} required aria-label="Cuándo" />
      {usuarios.length > 0 && <SelectUsuario usuarios={usuarios} value={yoId} vacio="Sin asignar" />}
      <label className="pf-chk"><input type="checkbox" name="prioridad" value="alta" /> Urgente</label>
      <button className="btn" disabled={pending}>{pending ? "…" : "Añadir"}</button>
      <Estado r={r} />
    </form>
  );
}

/* ---------- Equipo ---------- */
export function NuevoUsuarioForm() {
  const [r, action, pending] = useActionState(crearUsuario, null);
  const ref = useResetOnOk(r);
  return (
    <form action={action} ref={ref} className="pf-grid crm-form">
      <label>Nombre<input name="nombre" required placeholder="Herminia" /></label>
      <label>Email<input name="email" type="email" required /></label>
      <label>Contraseña inicial<input name="password" type="text" minLength={8} required autoComplete="off" /></label>
      <label>Permisos
        <select name="rol" defaultValue="agente"><option value="agente">Agente</option><option value="admin">Administrador</option></select>
      </label>
      <div className="span2 pl-save"><button className="btn" disabled={pending}>{pending ? "…" : "Añadir persona"}</button><Estado r={r} /></div>
    </form>
  );
}

export function EditarUsuarioForm({ u }: { u: Usuario }) {
  const [r, action, pending] = useActionState(editarUsuario, null);
  return (
    <form action={action} className="crm-user-edit">
      <input type="hidden" name="id" value={u.id} />
      <select name="rol" defaultValue={u.rol} aria-label="Permisos"><option value="agente">Agente</option><option value="admin">Administrador</option></select>
      <label className="pf-chk"><input type="checkbox" name="activo" defaultChecked={u.activo} /> Puede entrar</label>
      <input name="password" type="text" minLength={8} placeholder="Nueva contraseña (opcional)" autoComplete="off" aria-label="Nueva contraseña" />
      <button className="btn" disabled={pending}>{pending ? "…" : "Guardar"}</button>
      <Estado r={r} />
    </form>
  );
}

export function MiPasswordForm() {
  const [r, action, pending] = useActionState(cambiarMiPassword, null);
  const ref = useResetOnOk(r);
  return (
    <form action={action} ref={ref} className="pf-grid crm-form">
      <label>Contraseña actual<input name="actual" type="password" required autoComplete="current-password" /></label>
      <label>Nueva contraseña<input name="nueva" type="password" minLength={8} required autoComplete="new-password" /></label>
      <div className="pl-save"><button className="btn" disabled={pending}>{pending ? "…" : "Cambiar"}</button><Estado r={r} /></div>
    </form>
  );
}

/* ---------- Embudo: selector de etapa en la ficha ---------- */
export function EtapaSelect({ id, etapa, etapas }: { id: string; etapa: string; etapas: readonly { id: string; label: string }[] }) {
  const [pending, start] = useTransition();
  const [r, setR] = useState<Res>(null);
  return (
    <label className="crm-etapa">
      Etapa
      <select defaultValue={etapa} disabled={pending} onChange={(e) => { const v = e.target.value; start(async () => setR(await moverEtapa(id, v))); }}>
        {etapas.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
      </select>
      {r?.error && <span className="panel-error">{r.error}</span>}
    </label>
  );
}

/* ---------- Embudo: tablero kanban ---------- */
export type Tarjeta = { id: string; nombre: string; etapa: string; valor: string; meta: string; tags: string[] };
export function Kanban({ etapas, tarjetas }: { etapas: readonly { id: string; label: string }[]; tarjetas: Tarjeta[] }) {
  const [items, mover] = useOptimistic(tarjetas, (st, m: { id: string; etapa: string }) => st.map((t) => (t.id === m.id ? { ...t, etapa: m.etapa } : t)));
  const [, start] = useTransition();
  const [sobre, setSobre] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const soltar = (id: string, etapa: string) => {
    setSobre(null);
    start(async () => {
      mover({ id, etapa });
      const r = await moverEtapa(id, etapa);
      setError(r?.error ?? null);
    });
  };
  return (
    <>
      {error && <p className="panel-error">{error}</p>}
      <div className="crm-kanban">
        {etapas.map((e) => {
          const col = items.filter((t) => t.etapa === e.id);
          return (
            <section key={e.id} className={`crm-col ${sobre === e.id ? "over" : ""}`}
              onDragOver={(ev) => { ev.preventDefault(); setSobre(e.id); }} onDragLeave={() => setSobre(null)}
              onDrop={(ev) => { ev.preventDefault(); const id = ev.dataTransfer.getData("text/plain"); if (id) soltar(id, e.id); }}>
              <h2>{e.label} <b>{col.length}</b></h2>
              {col.map((t) => (
                <article key={t.id} className="crm-card" draggable onDragStart={(ev) => ev.dataTransfer.setData("text/plain", t.id)}>
                  <Link href={`/panel/contactos/${t.id}`}><b>{t.nombre}</b></Link>
                  {t.valor && <span className="crm-card-val">{t.valor}</span>}
                  <span className="crm-card-meta">{t.meta}</span>
                  {t.tags.length > 0 && <span className="crm-li-tags">{t.tags.map((x) => <i key={x}>#{x}</i>)}</span>}
                  <select aria-label="Mover a" value={t.etapa} onChange={(ev) => soltar(t.id, ev.target.value)}>
                    {etapas.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </select>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}

/* ---------- Agenda: nueva cita ---------- */
export function CitaForm({
  contactos, pisos, usuarios, yoId, defaultInicio, contactoFijo,
}: {
  contactos?: { id: string; nombre: string; telefono: string | null }[]; pisos: { id: string; titulo: string }[]; usuarios: Usuario[];
  yoId: string | null; defaultInicio: string; contactoFijo?: string;
}) {
  const [r, action, pending] = useActionState(crearCita, null);
  const ref = useResetOnOk(r);
  const [texto, setTexto] = useState("");
  const elegido = contactos?.find((c) => `${c.nombre}${c.telefono ? ` · ${c.telefono}` : ""}` === texto);
  return (
    <form action={action} ref={ref} className="pf-grid crm-form">
      <label>Tipo
        <select name="tipo" defaultValue="visita">{Object.entries(TIPOS_CITA).map(([v, x]) => <option key={v} value={v}>{x.icon} {x.label}</option>)}</select>
      </label>
      <label>Día y hora<input name="inicio" type="datetime-local" defaultValue={defaultInicio} required /></label>
      <label>Duración
        <select name="duracion" defaultValue="30">
          <option value="15">15 min</option><option value="30">30 min</option><option value="45">45 min</option>
          <option value="60">1 hora</option><option value="90">1 h 30</option><option value="120">2 horas</option>
        </select>
      </label>
      {contactoFijo ? <input type="hidden" name="contacto_id" value={contactoFijo} /> : (
        <label className="span2">Cliente <span className="pf-help">escribe para buscar</span>
          <input list="crm-contactos" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre o teléfono" />
          <datalist id="crm-contactos">{contactos?.map((c) => <option key={c.id} value={`${c.nombre}${c.telefono ? ` · ${c.telefono}` : ""}`} />)}</datalist>
          <input type="hidden" name="contacto_id" value={elegido?.id ?? ""} />
        </label>
      )}
      {pisos.length > 0 && (
        <label className={contactoFijo ? "span2" : ""}>Piso
          <select name="piso_id" defaultValue=""><option value="">—</option>{pisos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select>
        </label>
      )}
      {usuarios.length > 0 && (
        <label>Quién va
          <select name="usuario_id" defaultValue={yoId ?? ""}><option value="">Sin asignar</option>{usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>
        </label>
      )}
      <label className="span2">Lugar <span className="pf-help">opcional</span><input name="lugar" maxLength={200} placeholder="Dirección o «oficina»" /></label>
      <label className="span3">Título <span className="pf-help">si lo dejas vacío se pone solo</span><input name="titulo" maxLength={200} /></label>
      <label className="span3">Notas<textarea name="notas" rows={2} maxLength={2000} /></label>
      <div className="span3 pl-save">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar cita"}</button>
        {!contactoFijo && texto && !elegido && <span className="pf-help">No es un contacto guardado: la cita quedará sin cliente.</span>}
        <Estado r={r} />
      </div>
    </form>
  );
}

/* ---------- Comprador: qué busca ---------- */
export function BusquedaForm({ id, b, zonas }: { id: string; b: Busqueda; zonas: string[] }) {
  const [r, action, pending] = useActionState(guardarBusqueda, null);
  return (
    <form action={action} className="pf-grid crm-form">
      <input type="hidden" name="id" value={id} />
      <label className="pf-chk span3 star"><input type="checkbox" name="busca_activa" defaultChecked={b.busca_activa} /> Está buscando piso ahora (cruzar con los pisos)</label>
      <label className="span3">Zonas <span className="pf-help">separadas por comas</span>
        <input name="busca_municipios" list="crm-zonas" defaultValue={b.busca_municipios.join(", ")} placeholder="Viladecans, Gavà, Castelldefels" />
        <datalist id="crm-zonas">{zonas.map((z) => <option key={z} value={z} />)}</datalist>
      </label>
      <label>Precio mínimo (€)<input name="busca_precio_min" inputMode="numeric" defaultValue={b.busca_precio_min ?? ""} /></label>
      <label>Precio máximo (€)<input name="busca_precio_max" inputMode="numeric" defaultValue={b.busca_precio_max ?? ""} placeholder="250000" /></label>
      <label>Habitaciones (mín.)<input name="busca_habitaciones" type="number" min={0} max={10} defaultValue={b.busca_habitaciones ?? ""} /></label>
      <label>m² (mín.)<input name="busca_m2" type="number" min={0} defaultValue={b.busca_m2 ?? ""} /></label>
      <fieldset className="pf-extras span3">
        <legend>Tipo de vivienda</legend>
        {TIPOS_PISO.map((t) => <label key={t} className="pf-chk"><input type="checkbox" name="busca_tipos" value={t} defaultChecked={b.busca_tipos.includes(t)} /> {t}</label>)}
      </fieldset>
      <fieldset className="pf-extras span3">
        <legend>Imprescindible</legend>
        {EXTRAS.map(([k, l]) => <label key={k} className="pf-chk"><input type="checkbox" name="busca_extras" value={k} defaultChecked={b.busca_extras.includes(k)} /> {l}</label>)}
      </fieldset>
      <label className="span3">Otras preferencias<textarea name="busca_notas" rows={2} defaultValue={b.busca_notas ?? ""} placeholder="Cerca de colegios, planta alta, necesita hipoteca…" /></label>
      <div className="span3 pl-save"><button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar búsqueda"}</button><Estado r={r} /></div>
    </form>
  );
}

/* ---------- Enviar un piso por WhatsApp (y dejarlo apuntado) ---------- */
export function EnviarPiso({ contactoId, pisoId, href, enviado }: { contactoId: string; pisoId: string; href: string | null; enviado?: boolean }) {
  const [pending, start] = useTransition();
  const [hecho, setHecho] = useState(!!enviado);
  return (
    <span className="crm-enviar">
      {href && (
        <a className="btn" href={href} target="_blank" rel="noreferrer"
          onClick={() => start(async () => { const r = await relacionPiso(contactoId, pisoId, "enviado"); if (r?.ok) setHecho(true); })}>
          💬 {hecho ? "Reenviar" : "Enviar por WhatsApp"}
        </a>
      )}
      {!href && !hecho && (
        <button className="btn" disabled={pending} onClick={() => start(async () => { const r = await relacionPiso(contactoId, pisoId, "enviado"); if (r?.ok) setHecho(true); })}>Marcar como enviado</button>
      )}
      {hecho && <span className="crm-ok">Enviado ✓</span>}
    </span>
  );
}

/* ---------- Relación contacto ↔ piso ---------- */
export function RelacionSelect({ contactoId, pisoId, relacion }: { contactoId: string; pisoId: string; relacion: string }) {
  const [pending, start] = useTransition();
  return (
    <select aria-label="Relación con el piso" defaultValue={relacion} disabled={pending}
      onChange={(e) => { const v = e.target.value; start(async () => { await relacionPiso(contactoId, pisoId, v); }); }}>
      {Object.entries(RELACIONES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}

export function VincularPiso({ contactoId, pisos, porDefecto = "interesado" }: { contactoId: string; pisos: { id: string; titulo: string }[]; porDefecto?: string }) {
  const [pending, start] = useTransition();
  const [piso, setPiso] = useState("");
  const [rel, setRel] = useState(porDefecto);
  const [r, setR] = useState<Res>(null);
  if (pisos.length === 0) return null;
  return (
    <div className="crm-tarea-form">
      <select value={piso} onChange={(e) => setPiso(e.target.value)} aria-label="Piso">
        <option value="">Elige un piso…</option>
        {pisos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
      </select>
      <select value={rel} onChange={(e) => setRel(e.target.value)} aria-label="Relación">
        {Object.entries(RELACIONES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <button className="btn" type="button" disabled={!piso || pending} onClick={() => start(async () => { setR(await relacionPiso(contactoId, piso, rel)); setPiso(""); })}>Vincular</button>
      <Estado r={r} />
    </div>
  );
}
