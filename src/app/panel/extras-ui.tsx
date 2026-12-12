"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { guardarOperacion, guardarPlantilla, importarContactos, registrarEnvio, subirDocumento } from "./extras-actions";
import type { Res } from "./crm-actions";
import { ESTADOS_OP, TIPOS_DOC, comision, rellenar, type Operacion, type Plantilla } from "@/lib/extras";
import type { Usuario } from "@/lib/crm";

function Estado({ r }: { r: Res }) {
  if (!r) return null;
  return r.error ? <p className="panel-error" role="alert">{r.error}</p> : <span className="crm-ok" role="status">{r.ok}</span>;
}
function useResetOnOk(r: Res) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (r?.ok) ref.current?.reset(); }, [r]);
  return ref;
}

/* ---------- Enviar una plantilla por WhatsApp o email ---------- */
export function EnviarPlantilla({
  contactoId, plantillas, vars, telefono, email, pisos,
}: {
  contactoId: string; plantillas: Plantilla[]; vars: Record<string, string>; telefono: string | null; email: string | null;
  pisos: { id: string; titulo: string; precio: string; enlace: string }[];
}) {
  const [pid, setPid] = useState(plantillas[0]?.id ?? "");
  const [pisoId, setPisoId] = useState("");
  const p = plantillas.find((x) => x.id === pid);
  const piso = pisos.find((x) => x.id === pisoId);
  const relleno = useMemo(
    () => (p ? rellenar(p.texto, { ...vars, piso: piso?.titulo ?? vars.piso, precio: piso?.precio ?? vars.precio, enlace: piso?.enlace ?? vars.enlace }) : ""),
    [p, piso, vars],
  );
  // El texto se puede retocar; si cambias de plantilla o de piso, vuelve al texto rellenado.
  const [editado, setEditado] = useState<{ base: string; texto: string } | null>(null);
  const texto = editado && editado.base === relleno ? editado.texto : relleno;
  const setTexto = (t: string) => setEditado({ base: relleno, texto: t });
  const [estado, setEstado] = useState<Res>(null);
  if (plantillas.length === 0) return <p className="panel-empty">No hay plantillas. Créalas en <a href="/panel/plantillas">Plantillas</a>.</p>;
  const apuntar = async () => setEstado(await registrarEnvio(contactoId, p!.canal, p!.nombre, texto));
  const tel = (telefono ?? "").replace(/[^\d+]/g, "");
  const wa = tel ? `https://wa.me/${tel.startsWith("+") ? tel.slice(1) : tel.length === 9 ? `34${tel}` : tel}?text=${encodeURIComponent(texto)}` : null;
  const mail = email ? `mailto:${email}?subject=${encodeURIComponent(p?.asunto ?? "")}&body=${encodeURIComponent(texto)}` : null;
  return (
    <div className="crm-plantilla">
      <div className="crm-act-row">
        <select value={pid} onChange={(e) => setPid(e.target.value)} aria-label="Plantilla">
          {plantillas.map((x) => <option key={x.id} value={x.id}>{x.canal === "email" ? "✉️" : "💬"} {x.nombre}</option>)}
        </select>
        {pisos.length > 0 && /\{(piso|precio|enlace)\}/.test(p?.texto ?? "") && (
          <select value={pisoId} onChange={(e) => setPisoId(e.target.value)} aria-label="Piso">
            <option value="">Elige el piso…</option>
            {pisos.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}
          </select>
        )}
      </div>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={5} aria-label="Mensaje" />
      <div className="pl-save">
        {p?.canal === "whatsapp" && wa && <a className="btn wa" href={wa} target="_blank" rel="noreferrer" onClick={apuntar}>💬 Abrir en WhatsApp</a>}
        {p?.canal === "email" && mail && <a className="btn" href={mail} onClick={apuntar}>✉️ Abrir en el correo</a>}
        {((p?.canal === "whatsapp" && !wa) || (p?.canal === "email" && !mail)) && <span className="pf-help">Falta el {p?.canal === "email" ? "email" : "teléfono"} del contacto.</span>}
        <button type="button" className="panel-link" onClick={() => navigator.clipboard?.writeText(texto)}>Copiar texto</button>
        <Estado r={estado} />
      </div>
    </div>
  );
}

/* ---------- Subir documento ---------- */
export function DocumentoForm({ contactoId, pisoId }: { contactoId?: string; pisoId?: string }) {
  const [r, action, pending] = useActionState(subirDocumento, null);
  const ref = useResetOnOk(r);
  return (
    <form action={action} ref={ref} className="crm-tarea-form">
      {contactoId && <input type="hidden" name="contacto_id" value={contactoId} />}
      {pisoId && <input type="hidden" name="piso_id" value={pisoId} />}
      <select name="tipo" defaultValue="otro" aria-label="Tipo de documento">
        {Object.entries(TIPOS_DOC).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx" aria-label="Archivo" />
      <button className="btn" disabled={pending}>{pending ? "Subiendo…" : "Subir"}</button>
      <Estado r={r} />
    </form>
  );
}

/* ---------- Plantillas ---------- */
export function PlantillaForm({ p }: { p?: Plantilla }) {
  const [r, action, pending] = useActionState(guardarPlantilla, null);
  const ref = useResetOnOk(p ? null : r);
  return (
    <form action={action} ref={ref} className="pf-grid crm-form">
      {p && <input type="hidden" name="id" value={p.id} />}
      <label className="span2">Nombre<input name="nombre" defaultValue={p?.nombre} required maxLength={80} /></label>
      <label>Canal
        <select name="canal" defaultValue={p?.canal ?? "whatsapp"}><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select>
      </label>
      <label className="span2">Asunto (solo email)<input name="asunto" defaultValue={p?.asunto ?? ""} maxLength={200} /></label>
      <label>Orden<input name="orden" type="number" defaultValue={p?.orden ?? 0} /></label>
      <label className="span3">Texto <span className="pf-help">huecos: {"{nombre} {piso} {precio} {enlace} {agente} {fecha}"}</span>
        <textarea name="texto" rows={5} defaultValue={p?.texto} required maxLength={4000} />
      </label>
      <div className="span3 pl-save"><button className="btn" disabled={pending}>{pending ? "…" : p ? "Guardar" : "Crear plantilla"}</button><Estado r={r} /></div>
    </form>
  );
}

/* ---------- Operación (venta) ---------- */
export function OperacionForm({
  o, pisos, contactos, usuarios,
}: { o?: Operacion; pisos: { id: string; titulo: string }[]; contactos: { id: string; nombre: string; tipo: string }[]; usuarios: Usuario[] }) {
  const [r, action, pending] = useActionState(guardarOperacion, null);
  const [precio, setPrecio] = useState(o?.precio?.toString() ?? "");
  const [pct, setPct] = useState(o?.comision_pct?.toString() ?? "3");
  const [fija, setFija] = useState(o?.comision_fija?.toString() ?? "");
  const n = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));
  const honorarios = comision({ precio: n(precio), comision_pct: n(pct), comision_fija: n(fija) });
  const sel = (name: string, value: string | null | undefined, lista: { id: string; nombre: string }[], vacio: string) => (
    <select name={name} defaultValue={value ?? ""}><option value="">{vacio}</option>{lista.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
  );
  return (
    <form action={action} className="pf-grid crm-form">
      {o && <input type="hidden" name="id" value={o.id} />}
      <label className="span2">Piso
        <select name="piso_id" defaultValue={o?.piso_id ?? ""}><option value="">— (escribe un título)</option>{pisos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select>
      </label>
      <label>Estado
        <select name="estado" defaultValue={o?.estado ?? "reservada"}>{Object.entries(ESTADOS_OP).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </label>
      <label className="span3">Título <span className="pf-help">si no eliges piso</span><input name="titulo" defaultValue={o?.titulo ?? ""} maxLength={200} /></label>
      <label>Vendedor{sel("vendedor_id", o?.vendedor_id, contactos.filter((c) => c.tipo === "propietario"), "—")}</label>
      <label>Comprador{sel("comprador_id", o?.comprador_id, contactos.filter((c) => c.tipo !== "propietario"), "—")}</label>
      <label>Agente{sel("agente_id", o?.agente_id, usuarios, "—")}</label>
      <label>Precio de venta (€)<input name="precio" inputMode="numeric" value={precio} onChange={(e) => setPrecio(e.target.value)} /></label>
      <label>Honorarios (%)<input name="comision_pct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} /></label>
      <label>…o importe fijo (€)<input name="comision_fija" inputMode="numeric" value={fija} onChange={(e) => setFija(e.target.value)} /></label>
      <p className="span3 crm-honorarios">Honorarios de la agencia: <b>{new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(honorarios)}</b> (sin IVA)</p>
      <label>Comisión del agente (% de los honorarios)<input name="reparto_agente_pct" inputMode="decimal" defaultValue={o?.reparto_agente_pct ?? ""} /></label>
      <label>Fecha arras<input type="date" name="fecha_arras" defaultValue={o?.fecha_arras ?? ""} /></label>
      <label>Fecha escritura<input type="date" name="fecha_escritura" defaultValue={o?.fecha_escritura ?? ""} /></label>
      <label>Fecha cobro<input type="date" name="fecha_cobro" defaultValue={o?.fecha_cobro ?? ""} /></label>
      <label className="span2">Notas<input name="notas" defaultValue={o?.notas ?? ""} maxLength={3000} /></label>
      <div className="span3 pl-save"><button className="btn" disabled={pending}>{pending ? "Guardando…" : o ? "Guardar cambios" : "Crear operación"}</button><Estado r={r} /></div>
    </form>
  );
}

/* ---------- Importar contactos ---------- */
export function ImportarForm() {
  const [r, action, pending] = useActionState(importarContactos, null);
  return (
    <form action={action} className="pf-grid crm-form">
      <label className="span2">Archivo CSV <span className="pf-help">exportado de Excel, Google Sheets, Idealista, el móvil…</span><input type="file" name="file" accept=".csv,.txt,text/csv" /></label>
      <label>Tipo por defecto
        <select name="tipo" defaultValue="comprador"><option value="comprador">Comprador</option><option value="propietario">Propietario</option><option value="inversor">Inversor</option><option value="otro">Otro</option></select>
      </label>
      <label className="span3">…o pega aquí las filas
        <textarea name="csv" rows={6} placeholder={"nombre;telefono;email;etiquetas\nAna López;612345678;ana@ejemplo.com;inversor"} />
      </label>
      <div className="span3 pl-save"><button className="btn" disabled={pending}>{pending ? "Importando…" : "Importar"}</button><Estado r={r} /></div>
    </form>
  );
}
