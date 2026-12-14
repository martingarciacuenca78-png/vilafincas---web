import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { CONTACTO_COLS, desdeAhora, fechaHora, listUsuarios, type Contacto } from "@/lib/crm";
import {
  DOSSIER_COLS, MAX_TESTIGOS, SERVICIOS, SERVICIOS_KEYS, borradorDossier, compradoresZona, normalizarDatos, type Dossier as DossierRow,
} from "@/lib/dossier";
import { MUNICIPIOS, TIPOS } from "@/lib/lead";
import { ESTADOS_VIV, PLANTAS } from "@/lib/valorador";
import { siteUrl } from "@/lib/email";
import Dossier from "@/components/Dossier";
import DossierBar from "@/components/DossierBar";
import PanelNav from "../../../PanelNav";
import { guardarDossier } from "../../dossier-actions";

export const metadata: Metadata = { title: "Dossier de captación · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

export default async function DossierPanel({ params, searchParams }: PageProps<"/panel/contactos/[id]/dossier">) {
  const ses = await requireSession();
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = supabaseAdmin();
  const { data: c } = await db.from("contactos").select(CONTACTO_COLS).eq("id", id).maybeSingle();
  if (!c) notFound();
  const contacto = c as Contacto;
  const { data: row, error: tablaError } = await db.from("dossiers").select(DOSSIER_COLS).eq("contacto_id", id).maybeSingle();
  const guardado = row as DossierRow | null;
  const usuarios = await listUsuarios(db, false);
  const agente = usuarios.find((u) => u.id === contacto.asignado_a)?.nombre ?? (ses.usuarioId ? ses.nombre : null);
  const borrador = await borradorDossier(db, contacto, { nombre: agente, tel: null });
  const d = guardado ? normalizarDatos(guardado.datos, borrador.datos) : borrador.datos;
  const compradores = await compradoresZona(db, d);
  const enlace = guardado ? `${siteUrl()}/dossier/${guardado.token}` : null;
  const testigos = [...d.testigos, ...Array(MAX_TESTIGOS).fill(null)].slice(0, MAX_TESTIGOS);
  const municipios = MUNICIPIOS.includes(d.municipio as (typeof MUNICIPIOS)[number]) ? [...MUNICIPIOS] : [d.municipio, ...MUNICIPIOS];
  const tipos = (TIPOS as readonly string[]).includes(d.tipo) ? [...TIPOS] : [d.tipo, ...TIPOS];

  return (
    <main className="panel dossier-panel">
      <div className="no-print">
        <PanelNav active="/panel/contactos" />
        <p className="crumbs-p"><Link href={`/panel/contactos/${id}`}>← {contacto.nombre}</Link></p>
        <h1>Dossier de captación</h1>
        {tablaError && <p className="panel-error">Para guardar el dossier, ejecuta una vez el SQL <b>0013_dossier.sql</b> en Supabase (SQL Editor). Mientras, puedes verlo e imprimirlo con los datos que ya tiene el CRM.</p>}
        {sp.ok === "1" && <p className="pf-ok">Guardado ✓</p>}
        {sp.error === "1" && <p className="panel-error">No se ha podido guardar. ¿Has ejecutado el SQL 0013_dossier.sql?</p>}
        <p className="crm-t-meta">
          {guardado
            ? <>Enlace privado para el propietario listo. {guardado.aperturas > 0 ? `Lo ha abierto ${guardado.aperturas} ${guardado.aperturas === 1 ? "vez" : "veces"} (última: ${fechaHora.format(new Date(guardado.abierto_at!))}).` : "Todavía no lo ha abierto."}</>
            : "Borrador con lo que ya sabe el CRM. Revisa los datos, pulsa «Guardar» y tendrás también un enlace para enviárselo al propietario."}
        </p>

        <details className="crm-box crm-det" open={!guardado}>
          <summary><h2 className="pf-h">Editar el dossier</h2></summary>
          <form action={guardarDossier} className="dossier-edit">
            <input type="hidden" name="contacto_id" value={id} />
            <input type="hidden" name="piso_id" value={borrador.pisoId ?? ""} />
            <fieldset>
              <legend>Vivienda</legend>
              <label className="ancho">Dirección o referencia (opcional)<input name="direccion" defaultValue={d.direccion ?? ""} placeholder="Ej.: Carrer de Sant Climent, Viladecans" /></label>
              <label>Municipio<select name="municipio" defaultValue={d.municipio}>{municipios.filter((m) => m !== "Otro municipio").map((m) => <option key={m}>{m}</option>)}</select></label>
              <label>Tipo<select name="tipo" defaultValue={d.tipo}>{tipos.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label>m²<input name="m2" inputMode="numeric" defaultValue={d.m2 ?? ""} /></label>
              <label>Habitaciones<input name="habitaciones" inputMode="numeric" defaultValue={d.habitaciones ?? ""} /></label>
              <label>Baños<input name="banos" inputMode="numeric" defaultValue={d.banos ?? ""} /></label>
              <label>Planta<select name="planta" defaultValue={d.planta ?? ""}><option value="">—</option>{[...new Set([...(d.planta ? [d.planta] : []), ...PLANTAS])].map((p) => <option key={p}>{p}</option>)}</select></label>
              <label>Ascensor<select name="ascensor" defaultValue={d.ascensor === true ? "si" : d.ascensor === false ? "no" : ""}><option value="">—</option><option value="si">Sí</option><option value="no">No</option></select></label>
              <label>Estado<select name="estado" defaultValue={d.estado ?? ""}><option value="">—</option>{ESTADOS_VIV.map((e) => <option key={e}>{e}</option>)}</select></label>
              <label className="ancho">Extras (separados por comas)<input name="extras" defaultValue={d.extras.join(", ")} placeholder="Terraza, Parking, Trastero" /></label>
              <label className="ancho">Foto (enlace de la imagen, opcional)<input name="foto" defaultValue={d.foto ?? ""} placeholder="Se rellena sola si el piso tiene fotos en el panel" /></label>
            </fieldset>
            <fieldset>
              <legend>Valoración</legend>
              <label>Precio de salida (€)<input name="precio_salida" inputMode="numeric" defaultValue={d.precio_salida ?? ""} /></label>
              <label>Horquilla mínima (€)<input name="precio_min" inputMode="numeric" defaultValue={d.precio_min ?? ""} /></label>
              <label>Horquilla máxima (€)<input name="precio_max" inputMode="numeric" defaultValue={d.precio_max ?? ""} /></label>
              <label>€/m² medio de la zona<input name="eur_m2_zona" inputMode="numeric" defaultValue={d.eur_m2_zona ?? ""} /></label>
              <p className="pf-help ancho">Viviendas comparables (las sugiere el CRM con tus pisos y el radar; cambia o borra lo que quieras):</p>
              {testigos.map((t, i) => (
                <div key={i} className="dossier-testigo">
                  <input name={`t_texto_${i}`} defaultValue={t?.texto ?? ""} placeholder="Piso 3 hab. en Can Palmer" aria-label="Vivienda comparable" />
                  <input name={`t_m2_${i}`} inputMode="numeric" defaultValue={t?.m2 ?? ""} placeholder="m²" aria-label="m²" />
                  <input name={`t_precio_${i}`} inputMode="numeric" defaultValue={t?.precio ?? ""} placeholder="Precio €" aria-label="Precio" />
                  <select name={`t_sit_${i}`} defaultValue={t?.situacion ?? "en venta"} aria-label="Situación"><option value="en venta">En venta</option><option value="vendido">Vendido</option><option value="">—</option></select>
                </div>
              ))}
            </fieldset>
            <fieldset>
              <legend>Qué haremos (quita lo que no vayáis a hacer)</legend>
              {SERVICIOS_KEYS.map((k) => (
                <label key={k} className="chk"><input type="checkbox" name="servicios" value={k} defaultChecked={d.servicios.includes(k)} />{SERVICIOS[k].t}</label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Propuesta y agencia</legend>
              <label>Honorarios (si queréis mostrarlos)<input name="honorarios" defaultValue={d.honorarios ?? ""} placeholder="Ej.: 3 % + IVA" /></label>
              <label>Duración de la exclusiva (meses)<input name="exclusiva_meses" inputMode="numeric" defaultValue={d.exclusiva_meses ?? ""} placeholder="Ej.: 6" /></label>
              <label>Agente<input name="agente_nombre" defaultValue={d.agente_nombre ?? ""} placeholder="Herminia García" /></label>
              <label>Teléfono del agente<input name="agente_tel" defaultValue={d.agente_tel ?? ""} placeholder="Si se deja vacío, sale el de la oficina" /></label>
              <label className="ancho">Valoración en Google<input name="google" defaultValue={d.google ?? ""} placeholder="4,7 en Google · 157 reseñas" /></label>
              <label className="ancho">Experiencia de la agencia (solo datos reales; si se deja vacío no sale)<textarea name="experiencia" rows={2} defaultValue={d.experiencia ?? ""} placeholder="Ej.: Desde 19xx en Viladecans. Más de X viviendas vendidas en el Baix Llobregat." /></label>
              <label className="ancho">Mensaje personal para el propietario (opcional)<textarea name="nota" rows={2} defaultValue={d.nota ?? ""} placeholder="Ej.: Gracias por recibirnos. Su piso tiene una luz excelente: es lo que más vamos a destacar." /></label>
            </fieldset>
            <p><button className="btn">Guardar</button></p>
          </form>
        </details>
      </div>

      <DossierBar enlace={enlace} telefonoPropietario={contacto.telefono} emailPropietario={contacto.email} nombre={contacto.nombre.split(" ")[0]} />
      <div id="dossier">
        <Dossier d={d} propietario={contacto.nombre} compradores={compradores} fecha={new Date(guardado?.updated_at ?? desdeAhora(0))} />
      </div>
    </main>
  );
}
