"use server";

import { revalidatePath } from "next/cache";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { logActividad } from "@/lib/crm";
import {
  ESTADOS_RECOMPENSA, asegurarRecomendador, enlaceReferido, getAjustes, recomendadorPorCodigo, registrarReferido, textoInvitacion,
} from "@/lib/referidos";
import type { Res } from "./crm-actions";

const txt = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const SQL = "No se ha podido guardar. ¿Has ejecutado el SQL 0014_referidos.sql?";

/** Recompensa, bases y mensaje de invitación del programa. */
export async function guardarAjustesReferidos(_prev: Res, f: FormData): Promise<Res> {
  await requireSession();
  const { error } = await supabaseAdmin().from("referidos_ajustes").upsert({
    id: 1, recompensa: txt(f, "recompensa", 200), bases: txt(f, "bases", 6000), mensaje: txt(f, "mensaje", 1500), updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[referidos] ajustes", error.code, error.message);
    return { error: SQL };
  }
  revalidatePath("/panel/referidos");
  revalidatePath("/recomienda");
  return { ok: "Guardado ✓" };
}

export type Invitacion = { enlace: string; texto: string } | { error: string };

/** Crea (o recupera) el enlace personal del contacto y el mensaje para invitarle por WhatsApp. */
export async function crearEnlace(contactoId: string): Promise<Invitacion> {
  const ses = await requireSession();
  const id = uuid(contactoId);
  if (!id) return { error: "Contacto no válido." };
  const db = supabaseAdmin();
  const { data: c } = await db.from("contactos").select("nombre").eq("id", id).maybeSingle();
  if (!c) return { error: "Contacto no encontrado." };
  const codigo = await asegurarRecomendador(db, id, ses.nombre);
  if (!codigo) return { error: SQL };
  const a = await getAjustes(db);
  revalidatePath(`/panel/contactos/${id}`);
  revalidatePath("/panel/referidos");
  return { enlace: enlaceReferido(codigo), texto: textoInvitacion(a, c.nombre, codigo) };
}

/** Apunta en el historial que se le ha enviado la invitación. */
export async function apuntarInvitacion(contactoId: string): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(contactoId);
  if (!id) return { error: "Contacto no válido." };
  const db = supabaseAdmin();
  await db.from("recomendadores").update({ invitado_at: new Date().toISOString() }).eq("contacto_id", id);
  await logActividad(db, ses, { contacto_id: id, tipo: "whatsapp", texto: "🎁 Invitado al programa de referidos con su enlace personal." });
  // La tarea automática «Invitar a … a recomendarnos» queda hecha.
  await db.from("tareas").update({ hecha_at: new Date().toISOString() }).eq("contacto_id", id).is("hecha_at", null).like("titulo", "🎁 Invitar a %");
  revalidatePath(`/panel/contactos/${id}`);
  revalidatePath("/panel/referidos");
  revalidatePath("/panel/hoy");
  return { ok: "Apuntado en su historial ✓" };
}

/** Estado de la recompensa de una recomendación (y qué se le dio). */
export async function guardarRecompensa(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  const estado = String(f.get("estado") ?? "");
  if (!id || !(estado in ESTADOS_RECOMPENSA)) return { error: "Datos no válidos." };
  const db = supabaseAdmin();
  const { data: antes } = await db.from("referidos").select("recompensa_estado,recomendadores(contacto_id),contactos(nombre)").eq("id", id).maybeSingle();
  if (!antes) return { error: "Recomendación no encontrada." };
  const { error } = await db.from("referidos").update({
    recompensa_estado: estado, recompensa: txt(f, "recompensa", 200), notas: txt(f, "notas", 1000),
    entregada_at: estado === "entregada" ? new Date().toISOString() : null,
  }).eq("id", id);
  if (error) return { error: SQL };
  const recId = (antes.recomendadores as unknown as { contacto_id: string } | null)?.contacto_id;
  if (recId && antes.recompensa_estado !== estado && estado === "entregada") {
    const quien = (antes.contactos as unknown as { nombre: string } | null)?.nombre ?? "un contacto";
    await logActividad(db, ses, { contacto_id: recId, tipo: "nota", texto: `🎁 Recompensa entregada por recomendar a ${quien}${txt(f, "recompensa") ? `: ${txt(f, "recompensa")}` : ""}.` });
    await db.from("tareas").update({ hecha_at: new Date().toISOString() }).eq("contacto_id", recId).is("hecha_at", null).like("titulo", "🎁 Entregar recompensa%");
  }
  revalidatePath("/panel/referidos");
  return { ok: "Guardado ✓" };
}

/** Apuntar a mano que alguien nos ha recomendado (p. ej. llamó y dijo «vengo de parte de…»). */
export async function apuntarRecomendacion(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const recomendador = uuid(f.get("recomendador_id")), referido = uuid(f.get("referido_id"));
  if (!recomendador || !referido) return { error: "Elige quién recomienda y a quién." };
  if (recomendador === referido) return { error: "Una persona no puede recomendarse a sí misma." };
  const db = supabaseAdmin();
  const codigo = await asegurarRecomendador(db, recomendador, ses.nombre);
  const rec = codigo ? await recomendadorPorCodigo(db, codigo) : null;
  if (!rec) return { error: SQL };
  const r = await registrarReferido(db, rec, referido, "manual", false, ses.nombre);
  if (r === "ya") return { error: "Esa persona ya consta como recomendada por alguien." };
  if (r !== "ok") return { error: SQL };
  revalidatePath("/panel/referidos");
  revalidatePath(`/panel/contactos/${referido}`);
  revalidatePath(`/panel/contactos/${recomendador}`);
  return { ok: "Recomendación apuntada ✓" };
}

/** Quitar una recomendación apuntada por error. */
export async function borrarRecomendacion(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  if (!id || ses.rol !== "admin") return;
  await supabaseAdmin().from("referidos").delete().eq("id", id);
  revalidatePath("/panel/referidos");
}

/** Pausar o reactivar el enlace de alguien (si se desactiva, su enlace ya no cuenta recomendaciones). */
export async function activarEnlace(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  await supabaseAdmin().from("recomendadores").update({ activo: f.get("activo") === "1" }).eq("id", id);
  revalidatePath("/panel/referidos");
}
