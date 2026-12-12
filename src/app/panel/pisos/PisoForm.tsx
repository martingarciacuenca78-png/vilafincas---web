"use client";

import { useActionState } from "react";
import { savePiso } from "./actions";
import { ESTADOS_PISO, ESTADO_PISO_LABEL, EXTRAS, TIPOS_PISO, type Piso } from "@/lib/pisos";

export default function PisoForm({ p }: { p?: Piso }) {
  const [res, action, pending] = useActionState(savePiso, null);
  return (
    <form action={action} className="pform">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="pf-grid">
        <label className="span2">Título *<input name="titulo" required maxLength={140} defaultValue={p?.titulo} placeholder="Piso luminoso junto a la Rambla" /></label>
        <label>Estado
          <select name="estado" defaultValue={p?.estado ?? "borrador"}>
            {ESTADOS_PISO.map((e) => <option key={e} value={e}>{ESTADO_PISO_LABEL[e]}</option>)}
          </select>
        </label>
        <label>Tipo
          <select name="tipo" defaultValue={p?.tipo ?? "Piso"}>{TIPOS_PISO.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label>Municipio *<input name="municipio" required list="munis" defaultValue={p?.municipio} placeholder="Viladecans" /></label>
        <label>Barrio<input name="barrio" defaultValue={p?.barrio ?? ""} placeholder="Centre" /></label>
        <label>Precio (€)<input name="precio" inputMode="numeric" defaultValue={p?.precio ?? ""} placeholder="239000" /></label>
        <label>Metros (m²)<input name="m2" inputMode="numeric" defaultValue={p?.m2 ?? ""} /></label>
        <label>Habitaciones<input name="habitaciones" inputMode="numeric" defaultValue={p?.habitaciones ?? ""} /></label>
        <label>Baños<input name="banos" inputMode="numeric" defaultValue={p?.banos ?? ""} /></label>
        <label>Planta<input name="planta" defaultValue={p?.planta ?? ""} placeholder="3.ª, Ático, Bajos…" /></label>
        <label>Cert. energético<input name="cert_energetico" defaultValue={p?.cert_energetico ?? ""} placeholder="E, En trámite…" /></label>
        <label>Referencia<input name="ref" defaultValue={p?.ref ?? ""} placeholder="VF-101" /></label>
        <label className="span3">Tour 3D / visita virtual (opcional)
          <input name="tour_url" defaultValue={p?.tour_url ?? ""} placeholder="Pega el enlace de Matterport, Kuula, CloudPano… o de una foto 360 (.jpg)" />
          <small className="pf-help">Puedes pegar el enlace o el código &lt;iframe&gt; completo. Déjalo vacío si el piso no tiene tour.</small>
        </label>
        <label className="span3">Descripción
          <textarea name="descripcion" rows={8} defaultValue={p?.descripcion ?? ""} placeholder="Deja una línea en blanco entre párrafos." />
        </label>
      </div>
      <fieldset className="pf-extras">
        <legend>Características</legend>
        {EXTRAS.map(([k, l]) => (
          <label key={k} className="pf-chk"><input type="checkbox" name={k} defaultChecked={p?.[k]} /> {l}</label>
        ))}
        <label className="pf-chk star"><input type="checkbox" name="destacado" defaultChecked={p?.destacado} /> ★ Destacado en la portada</label>
      </fieldset>
      <datalist id="munis">
        {["Viladecans", "Gavà", "Castelldefels", "Sant Boi de Llobregat", "El Prat de Llobregat", "Cornellà de Llobregat", "L'Hospitalet de Llobregat", "Barcelona", "Sitges", "Begues", "Sant Climent de Llobregat"].map((m) => <option key={m} value={m} />)}
      </datalist>
      <div className="pl-save">
        <button className="btn" disabled={pending}>{pending ? "Guardando…" : p ? "Guardar cambios" : "Crear piso y subir fotos"}</button>
        {res?.ok && <span role="status">{res.ok}</span>}
        {res?.error && <span role="alert" className="panel-error">{res.error}</span>}
      </div>
    </form>
  );
}
