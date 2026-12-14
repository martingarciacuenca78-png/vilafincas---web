"use client";

import { useActionState, useState } from "react";
import { enviarInformeAhora, guardarAjustesInforme, marcarInformeEnviado } from "../../informe-actions";
import type { Res } from "../../../crm-actions";

function Estado({ r }: { r: Res }) {
  if (!r) return null;
  return r.error ? <p className="panel-error" role="alert">{r.error}</p> : <span className="crm-ok" role="status">{r.ok}</span>;
}

/** Botones para enviar el informe: copiar (con formato), abrir en el email propio, descargar o enviar ya. */
export function AccionesInforme({
  pisoId, html, texto, asunto, email, auto,
}: { pisoId: string; html: string; texto: string; asunto: string; email: string | null; auto: boolean }) {
  const [estado, setEstado] = useState<Res>(null);
  const [enviando, setEnviando] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([texto], { type: "text/plain" }),
      })]);
      setEstado({ ok: "Copiado ✓ Pégalo en un email nuevo (Ctrl+V). Cuando lo envíes, pulsa «Ya lo he enviado»." });
    } catch {
      await navigator.clipboard.writeText(texto).catch(() => {});
      setEstado({ ok: "Copiado como texto ✓ Pégalo en un email nuevo." });
    }
  };
  const descargar = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`<!doctype html><meta charset="utf-8"><title>${asunto}</title>${html}`], { type: "text/html" }));
    a.download = "informe-semanal.html";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const mail = `mailto:${email ?? ""}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto.slice(0, 1800))}`;
  return (
    <div className="inf-acciones">
      <div className="crm-act-row">
        {auto && email && (
          <button className="btn" disabled={enviando} onClick={async () => { setEnviando(true); setEstado(await enviarInformeAhora(pisoId)); setEnviando(false); }}>
            {enviando ? "Enviando…" : `✉️ Enviar ahora a ${email}`}
          </button>
        )}
        <button className={auto ? "btn ghost dark" : "btn"} onClick={copiar}>📋 Copiar informe</button>
        <a className="btn ghost dark" href={mail}>✉️ Abrir en mi email</a>
        <button className="btn ghost dark" onClick={descargar}>⬇️ Descargar</button>
        <button className="panel-link" onClick={async () => setEstado(await marcarInformeEnviado(pisoId))}>✓ Ya lo he enviado</button>
      </div>
      <Estado r={estado} />
    </div>
  );
}

/** Recomendación de la agencia y activar o pausar el informe de este piso. */
export function AjustesInforme({ pisoId, nota, activo }: { pisoId: string; nota: string | null; activo: boolean }) {
  const [r, action, pending] = useActionState(guardarAjustesInforme, null);
  return (
    <form action={action} className="pform inf-ajustes">
      <input type="hidden" name="piso_id" value={pisoId} />
      <label>Vuestra recomendación de esta semana (opcional, sale la primera)
        <textarea name="nota" rows={3} maxLength={1500} defaultValue={nota ?? ""}
          placeholder="Ej.: Esta semana han venido dos familias muy interesadas. Os proponemos mantener el precio dos semanas más." />
      </label>
      <label className="pf-chk"><input type="checkbox" name="activo" defaultChecked={activo} /> Enviar este informe cada lunes</label>
      <div className="pl-save"><button className="btn" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button><Estado r={r} /></div>
    </form>
  );
}
