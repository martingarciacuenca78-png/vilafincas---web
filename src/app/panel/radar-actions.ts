"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { logActividad, normTel } from "@/lib/crm";
import { ESTADOS_RADAR } from "@/lib/radar";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

/** Cambia el estado de un anuncio del radar (contactado, descartado…). */
export async function estadoRadar(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  const estado = String(f.get("estado") ?? "");
  if (id && estado in ESTADOS_RADAR) await supabaseAdmin().from("radar_anuncios").update({ estado, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/panel/radar");
}

/** Pasa el propietario de un anuncio al CRM (ficha + historial con el enlace) y lo marca como contactado. */
export async function radarAlCRM(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  const nombre = String(f.get("nombre") ?? "").trim().slice(0, 120);
  const telefono = normTel(String(f.get("telefono") ?? ""));
  if (!id || !nombre) redirect("/panel/radar?err=1");
  const db = supabaseAdmin();
  const { data: a } = await db.from("radar_anuncios").select("*").eq("id", id).single();
  if (!a) redirect("/panel/radar?err=1");
  const { data: contactoId, error } = await db.rpc("crm_contacto_para", { p_nombre: nombre, p_tel: telefono, p_email: "", p_tipo: "propietario", p_origen: `radar:${a.portal}` });
  if (error || !contactoId) redirect("/panel/radar?err=1");
  await logActividad(db, ses, {
    contacto_id: contactoId as string, tipo: "nota",
    texto: `Propietario captado del radar (${a.portal}): ${a.titulo ?? "anuncio"}${a.municipio ? ` en ${a.municipio}` : ""}${a.precio ? ` · ${a.precio.toLocaleString("es-ES")} €` : ""}. ${a.url}`,
  });
  await db.from("contactos").update({ etapa: "contactado", valor_estimado: a.precio ?? null }).eq("id", contactoId);
  await db.from("radar_anuncios").update({ contacto_id: contactoId, estado: "contactado", updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/panel/radar");
  redirect(`/panel/contactos/${contactoId}`);
}
