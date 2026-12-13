"use client";

import { useActionState } from "react";
import { updateMensaje } from "../actions";
import { ESTADOS_MSG, ESTADO_MSG_LABEL } from "@/lib/mensaje";

export default function MensajeEditor({ id, estado, notas }: { id: string; estado: string; notas: string }) {
  const [msg, action, pending] = useActionState(updateMensaje, null);
  return (
    <form action={action} className="pl-edit">
      <input type="hidden" name="id" value={id} />
      <label>
        Estado
        <select name="estado" defaultValue={estado}>
          {ESTADOS_MSG.map((v) => <option key={v} value={v}>{ESTADO_MSG_LABEL[v]}</option>)}
        </select>
      </label>
      <label>
        Notas
        <textarea name="notas" defaultValue={notas} rows={2} placeholder="Visita el sábado a las 11…" />
      </label>
      <div className="pl-save">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </form>
  );
}
