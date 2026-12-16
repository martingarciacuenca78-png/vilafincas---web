import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { siteUrl } from "./email";
import { MENSAJE_DEFECTO, recompensaTexto, type Ajustes, type VIAS } from "./referidos-base";

/** Programa de referidos (servidor): enlaces personales /r/<codigo>, recompensas y avisos. */

export * from "./referidos-base";

export const enlaceReferido = (codigo: string) => `${siteUrl()}/r/${codigo}`;

/** Texto que la persona que recomienda reenvía a sus conocidos. */
export const textoCompartir = (codigo: string) =>
  `Si estás pensando en vender (o comprar) una vivienda, te recomiendo Vilafincas, en Viladecans. Te ayudan con todo y puedes saber gratis cuánto vale tu casa aquí: ${enlaceReferido(codigo)}`;

export function textoInvitacion(a: Ajustes, nombre: string, codigo: string): string {
  return (a.mensaje?.trim() || MENSAJE_DEFECTO)
    .replaceAll("{nombre}", nombre.split(" ")[0] ?? "")
    .replaceAll("{enlace}", enlaceReferido(codigo))
    .replaceAll("{recompensa}", recompensaTexto(a));
}

export async function getAjustes(db: SupabaseClient): Promise<Ajustes & { error?: string }> {
  const { data, error } = await db.from("referidos_ajustes").select("recompensa,bases,mensaje").eq("id", 1).maybeSingle();
  if (error) return { recompensa: null, bases: null, mensaje: null, error: error.code };
  return { recompensa: data?.recompensa ?? null, bases: data?.bases ?? null, mensaje: data?.mensaje ?? null };
}

/** Código corto y difícil de adivinar (sin nombres: el enlace no revela quién es nadie). */
function nuevoCodigo(): string {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return [...randomBytes(7)].map((b) => abc[b % abc.length]).join("");
}

/** Devuelve el código del contacto; si aún no tiene, se lo crea. */
export async function asegurarRecomendador(db: SupabaseClient, contactoId: string, creadoPor: string): Promise<string | null> {
  const { data: ya } = await db.from("recomendadores").select("codigo").eq("contacto_id", contactoId).maybeSingle();
  if (ya?.codigo) return ya.codigo;
  for (let i = 0; i < 4; i++) {
    const codigo = nuevoCodigo();
    const { data, error } = await db.from("recomendadores").insert({ contacto_id: contactoId, codigo, creado_por: creadoPor }).select("codigo").single();
    if (data) return data.codigo;
    if (error?.code === "23505") {
      // O el código ya existía (otro intento) o se ha creado a la vez para este contacto.
      const { data: otro } = await db.from("recomendadores").select("codigo").eq("contacto_id", contactoId).maybeSingle();
      if (otro?.codigo) return otro.codigo;
      continue;
    }
    console.error("[referidos] crear código", error?.code, error?.message);
    return null;
  }
  return null;
}

export type Recomendador = { id: string; contacto_id: string; codigo: string; activo: boolean; nombre: string };

export async function recomendadorPorCodigo(db: SupabaseClient, codigo: string): Promise<Recomendador | null> {
  const { data } = await db.from("recomendadores").select("id,contacto_id,codigo,activo,contactos(nombre)").eq("codigo", codigo).maybeSingle();
  if (!data || !data.activo) return null;
  const c = data.contactos as unknown as { nombre: string } | null;
  return { id: data.id, contacto_id: data.contacto_id, codigo: data.codigo, activo: data.activo, nombre: c?.nombre ?? "" };
}

/**
 * Apunta que `contactoId` llegó recomendado por `rec`. Solo cuenta la primera recomendación de cada persona.
 * `yaEstaba` = la ficha existía antes (p. ej. ya era cliente): se marca para que la agencia decida.
 */
export async function registrarReferido(
  db: SupabaseClient, rec: Recomendador, contactoId: string, via: keyof typeof VIAS, yaEstaba: boolean, autor = "Web",
): Promise<"ok" | "ya" | "mismo" | "error"> {
  if (rec.contacto_id === contactoId) return "mismo";
  const { data: previo } = await db.from("referidos").select("id").eq("contacto_id", contactoId).maybeSingle();
  if (previo) return "ya";
  const { error } = await db.from("referidos").insert({ recomendador_id: rec.id, contacto_id: contactoId, via, ya_estaba: yaEstaba });
  if (error) {
    if (error.code === "23505") return "ya";
    console.error("[referidos] registrar", error.code, error.message);
    return "error";
  }
  const { data: c } = await db.from("contactos").select("nombre").eq("id", contactoId).single();
  await db.from("actividades").insert([
    { contacto_id: contactoId, tipo: "sistema", autor, texto: `🤝 Llega recomendado por ${rec.nombre} (programa de referidos).${yaEstaba ? " Ojo: ya estaba en el CRM antes." : ""}` },
    { contacto_id: rec.contacto_id, tipo: "sistema", autor, texto: `🤝 Ha recomendado a ${c?.nombre ?? "un contacto"}. Si se cierra la operación, toca darle la recompensa.` },
  ]);
  return "ok";
}

/**
 * Al escriturar o cobrar una operación: si el vendedor o el comprador llegó recomendado,
 * su recompensa pasa a «toca entregarla» y se crea una tarea para quien recomendó.
 */
export async function avisarRecompensas(db: SupabaseClient, contactoIds: string[], titulo: string, autor: string) {
  if (!contactoIds.length) return;
  const { data, error } = await db.from("referidos")
    .select("id,contacto_id,recomendador_id,recomendadores(contacto_id,contactos(nombre))")
    .in("contacto_id", contactoIds).eq("recompensa_estado", "pendiente");
  if (error || !data?.length) return;
  const { data: nombres } = await db.from("contactos").select("id,nombre").in("id", contactoIds);
  const nom = new Map((nombres ?? []).map((n) => [n.id, n.nombre]));
  for (const r of data) {
    const rec = r.recomendadores as unknown as { contacto_id: string; contactos: { nombre: string } | null } | null;
    if (!rec) continue;
    await db.from("referidos").update({ recompensa_estado: "a_entregar" }).eq("id", r.id);
    await db.from("tareas").insert({
      contacto_id: rec.contacto_id, titulo: `🎁 Entregar recompensa a ${rec.contactos?.nombre ?? ""} (recomendó a ${nom.get(r.contacto_id) ?? "un cliente"})`,
      detalle: `Se ha cerrado la operación «${titulo}». Márcala como entregada en Referidos.`,
      vence_at: new Date(Date.now() + 86_400_000).toISOString(), prioridad: "alta", creado_por: autor,
    });
    await db.from("actividades").insert({ contacto_id: rec.contacto_id, tipo: "sistema", autor, texto: `🎁 Se ha cerrado la operación de ${nom.get(r.contacto_id) ?? "la persona"}, a quien recomendó: toca entregarle la recompensa.` });
  }
}
