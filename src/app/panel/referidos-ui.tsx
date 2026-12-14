"use client";

import { useActionState, useState } from "react";
import { apuntarInvitacion, apuntarRecomendacion, crearEnlace, guardarAjustesReferidos, guardarRecompensa } from "./referidos-actions";
import type { Res } from "./crm-actions";
import { BASES_PLANTILLA, ESTADOS_RECOMPENSA, MENSAJE_DEFECTO, basesListas, type EstadoRecompensa } from "@/lib/referidos-base";

function Estado({ r }: { r: Res }) {
  if (!r) return null;
  return r.error ? <p className="panel-error" role="alert">{r.error}</p> : <span className="crm-ok" role="status">{r.ok}</span>;
}

function wa(tel: string | null, texto: string) {
  const t = (tel ?? "").replace(/[^\d+]/g, "");
  const num = t.startsWith("+") ? t.slice(1) : t.length === 9 ? `34${t}` : t;
  return `https://wa.me/${num}?text=${encodeURIComponent(texto)}`;
}

/** Enlace personal de un contacto + mensaje de invitación listo para WhatsApp. */
export function InvitarReferidos({
  contactoId, telefono, inicial, compacto = false,
}: {
  contactoId: string; telefono: string | null; inicial?: { enlace: string; texto: string } | null; compacto?: boolean;
}) {
  const [inv, setInv] = useState(inicial ?? null);
  const [texto, setTexto] = useState(inicial?.texto ?? "");
  const [r, setR] = useState<Res>(null);
  const [cargando, setCargando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  async function crear() {
    setCargando(true);
    const x = await crearEnlace(contactoId);
    setCargando(false);
    if ("error" in x) return setR({ error: x.error });
    setInv(x);
    setTexto(x.texto);
  }

  if (!inv)
    return (
      <div className="pl-save">
        <button type="button" className="btn" onClick={crear} disabled={cargando}>{cargando ? "Creando…" : "🎁 Invitar a recomendarnos"}</button>
        {!compacto && <span className="pf-help">Crea su enlace personal y un WhatsApp ya escrito.</span>}
        <Estado r={r} />
      </div>
    );
  return (
    <div className="crm-plantilla">
      {!compacto && <p className="crm-t-meta">Su enlace: <a href={inv.enlace} target="_blank" rel="noreferrer">{inv.enlace}</a></p>}
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={compacto ? 5 : 7} aria-label="Mensaje de invitación" />
      <div className="pl-save">
        <a className="btn wa" href={wa(telefono, texto)} target="_blank" rel="noreferrer" onClick={async () => setR(await apuntarInvitacion(contactoId))}>💬 Enviar por WhatsApp</a>
        <button type="button" className="panel-link" onClick={() => { navigator.clipboard?.writeText(texto); setCopiado(true); }}>{copiado ? "Copiado ✓" : "Copiar texto"}</button>
        <button type="button" className="panel-link" onClick={() => navigator.clipboard?.writeText(inv.enlace)}>Copiar solo el enlace</button>
        <Estado r={r} />
      </div>
    </div>
  );
}

/** Recompensa, bases y mensaje del programa. */
export function AjustesReferidos({ a }: { a: { recompensa: string | null; bases: string | null; mensaje: string | null } }) {
  const [r, action, pending] = useActionState(guardarAjustesReferidos, null);
  const [bases, setBases] = useState(a.bases ?? BASES_PLANTILLA);
  return (
    <form action={action} className="pf-grid crm-form">
      <label className="span3">Recompensa <span className="pf-help">lo que se lleva quien recomienda si se cierra la operación (p. ej. «un cheque regalo de … €»). Sale en la web y en el WhatsApp.</span>
        <input name="recompensa" defaultValue={a.recompensa ?? ""} maxLength={200} placeholder="un cheque regalo de … €" />
      </label>
      <label className="span3">Mensaje de invitación <span className="pf-help">huecos: {"{nombre} {enlace} {recompensa}"}</span>
        <textarea name="mensaje" rows={5} defaultValue={a.mensaje ?? MENSAJE_DEFECTO} maxLength={1500} />
      </label>
      <label className="span3">Bases del programa <span className="pf-help">rellena lo que está entre [corchetes]. Mientras quede alguno, la web no las muestra. Revísalas con vuestro gestor o abogado antes de publicarlas.</span>
        <textarea name="bases" rows={10} value={bases} onChange={(e) => setBases(e.target.value)} maxLength={6000} />
      </label>
      <div className="span3 pl-save">
        <button className="btn" disabled={pending}>{pending ? "…" : "Guardar"}</button>
        <span className="pf-help">{basesListas(bases) ? "✅ Las bases se mostrarán en /recomienda" : "⚠️ Quedan huecos [ ] por rellenar: la web aún no muestra las bases"}</span>
        <Estado r={r} />
      </div>
    </form>
  );
}

/** Cambiar el estado de la recompensa de una recomendación. */
export function RecompensaForm({ id, estado, recompensa, notas, porDefecto }: { id: string; estado: EstadoRecompensa; recompensa: string | null; notas: string | null; porDefecto: string | null }) {
  const [r, action, pending] = useActionState(guardarRecompensa, null);
  return (
    <form action={action} className="crm-act-row ref-recompensa">
      <input type="hidden" name="id" value={id} />
      <select name="estado" defaultValue={estado} aria-label="Estado de la recompensa">
        {Object.entries(ESTADOS_RECOMPENSA).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <input name="recompensa" defaultValue={recompensa ?? porDefecto ?? ""} placeholder="Qué se le da" maxLength={200} aria-label="Recompensa" />
      <input name="notas" defaultValue={notas ?? ""} placeholder="Notas" maxLength={1000} aria-label="Notas" />
      <button className="btn ghost" disabled={pending}>{pending ? "…" : "Guardar"}</button>
      <Estado r={r} />
    </form>
  );
}

/** Apuntar a mano una recomendación («vengo de parte de…»). */
export function ApuntarRecomendacion({ contactos, referidoId }: { contactos: { id: string; nombre: string }[]; referidoId?: string }) {
  const [r, action, pending] = useActionState(apuntarRecomendacion, null);
  return (
    <form action={action} className="crm-act-row">
      <select name="recomendador_id" required defaultValue="" aria-label="Quién recomienda">
        <option value="" disabled>Quién nos recomienda…</option>
        {contactos.filter((c) => c.id !== referidoId).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>
      {referidoId ? <input type="hidden" name="referido_id" value={referidoId} /> : (
        <select name="referido_id" required defaultValue="" aria-label="A quién recomienda">
          <option value="" disabled>A quién recomienda…</option>
          {contactos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      )}
      <button className="btn ghost" disabled={pending}>{pending ? "…" : "Apuntar"}</button>
      <Estado r={r} />
    </form>
  );
}
