"use server";

import { revalidatePath } from "next/cache";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { datosInforme, enviarInforme, informesAutoActivos, registrarInforme } from "@/lib/informe-propietario";
import type { Res } from "../crm-actions";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const ruta = (id: string) => `/panel/pisos/${id}/informe`;

/** Recomendación de la agencia para el informe y si se envía o no cada semana. */
export async function guardarAjustesInforme(_prev: Res, f: FormData): Promise<Res> {
  await requireSession();
  const id = uuid(f.get("piso_id"));
  if (!id) return { error: "Piso no válido." };
  const nota = String(f.get("nota") ?? "").trim().slice(0, 1500) || null;
  const { error } = await supabaseAdmin().from("pisos")
    .update({ informe_nota: nota, informe_nota_at: nota ? new Date().toISOString() : null, informe_activo: f.get("activo") === "on" })
    .eq("id", id);
  if (error) {
    console.error("[informe-prop] ajustes", error.code, error.message);
    return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0012_informe_propietario.sql?" };
  }
  revalidatePath(ruta(id));
  return { ok: "Guardado ✓" };
}

/** Corregir o quitar lo que dijo un comprador en una visita. */
export async function guardarOpinion(f: FormData) {
  await requireSession();
  const id = uuid(f.get("cita_id"));
  const piso = uuid(f.get("piso_id"));
  if (!id || !piso) return;
  const opinion = String(f.get("opinion") ?? "").trim().slice(0, 2000) || null;
  await supabaseAdmin().from("citas").update({ opinion }).eq("id", id).eq("piso_id", piso);
  revalidatePath(ruta(piso));
}

/** Enviar ya el informe al propietario (solo con dominio propio en Resend). */
export async function enviarInformeAhora(pisoId: string): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(pisoId);
  if (!id) return { error: "Piso no válido." };
  if (!informesAutoActivos()) return { error: "Para enviarlo desde aquí hace falta el dominio propio. Mientras, usa «Copiar» o «Abrir en mi email»." };
  const db = supabaseAdmin();
  const d = await datosInforme(db, id);
  if (!d?.propietario?.email) return { error: "Falta el email del propietario." };
  const ok = await enviarInforme(db, d, "manual", ses.nombre);
  revalidatePath(ruta(id));
  return ok ? { ok: `Enviado a ${d.propietario.email} ✓` } : { error: "No se ha podido enviar. Inténtalo más tarde." };
}

/** Apunta que el informe se ha enviado a mano (copiado o abierto en el email propio). */
export async function marcarInformeEnviado(pisoId: string): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(pisoId);
  if (!id) return { error: "Piso no válido." };
  const db = supabaseAdmin();
  const d = await datosInforme(db, id);
  if (!d) return { error: "Piso no encontrado." };
  await registrarInforme(db, d, "copia", ses.nombre);
  revalidatePath(ruta(id));
  return { ok: "Apuntado como enviado ✓" };
}
