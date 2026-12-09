"use client";

import { useActionState } from "react";
import { updateLead } from "./actions";

const OPCIONES = [
  ["nuevo", "Nuevo"], ["contactado", "Contactado"], ["valoracion", "Valoración"], ["exclusiva", "Exclusiva"], ["descartado", "Descartado"],
] as const;

export default function LeadEditor({ id, estado, notas }: { id: string; estado: string; notas: string }) {
  const [msg, action, pending] = useActionState(updateLead, null);
  return (
    <form action={action} className="pl-edit">
      <input type="hidden" name="id" value={id} />
      <label>
        Estado
        <select name="estado" defaultValue={estado}>
          {OPCIONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label>
        Notas
        <textarea name="notas" defaultValue={notas} rows={2} placeholder="Llamado el martes, quiere valoración el jueves…" />
      </label>
      <div className="pl-save">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </form>
  );
}
