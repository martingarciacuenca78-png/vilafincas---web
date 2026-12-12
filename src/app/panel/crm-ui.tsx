"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  actualizarContacto, cambiarMiPassword, crearContacto, crearTarea, crearUsuario, editarUsuario, registrarActividad, type Res,
} from "./crm-actions";
import { RESULTADOS, TIPOS_ACT, TIPOS_ACT_MANUAL, TIPOS_CONTACTO, type Contacto, type Usuario } from "@/lib/crm";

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
