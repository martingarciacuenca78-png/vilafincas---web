"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ESTADOS_MSG } from "@/lib/mensaje";
import { ESTADOS, ESTADO_LABEL, SESSION_COOKIE, SESSION_MAX_AGE, checkPassword, newSessionValue, requireSession, supabaseAdmin, verifyPassword, type Estado } from "@/lib/admin";
import { logActividad } from "@/lib/crm";

export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  if (!process.env.ADMIN_PASSWORD) return "El panel aún no tiene contraseña configurada (ADMIN_PASSWORD).";
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  let id: string | null = null;
  if (!email) {
    // Sin email: contraseña general de administrador.
    if (checkPassword(password)) id = "admin";
  } else {
    const { data } = await supabaseAdmin().from("usuarios").select("id,pass_hash,activo").eq("email", email).maybeSingle();
    if (data?.activo && verifyPassword(password, data.pass_hash)) id = data.id;
  }
  if (!id) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos a ciegas
    return email ? "Email o contraseña incorrectos." : "Contraseña incorrecta.";
  }
  (await cookies()).set(SESSION_COOKIE, newSessionValue(id)!, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/panel", maxAge: SESSION_MAX_AGE,
  });
  // El formulario hace una navegación completa a /panel al recibir "ok".
  return "ok";
}

export async function logout() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/panel" });
  redirect("/panel/entrar");
}

export async function updateLead(_prev: string | null, form: FormData): Promise<string | null> {
  const ses = await requireSession();
  const id = String(form.get("id") ?? "");
  const estado = String(form.get("estado") ?? "");
  const notas = String(form.get("notas") ?? "").slice(0, 5000);
  if (!id || !(ESTADOS as readonly string[]).includes(estado)) return "Datos no válidos.";
  const db = supabaseAdmin();
  const { data: antes } = await db.from("leads").select("*").eq("id", id).maybeSingle();
  const { error } = await db.from("leads").update({ estado, notas: notas.trim() || null }).eq("id", id);
  if (error) {
    console.error("[panel] error al actualizar", error.code, error.message);
    return "No se ha podido guardar.";
  }
  // Si el CRM está activo, el cambio de estado queda en el historial del contacto.
  if (antes?.contacto_id && antes.estado !== estado) {
    await logActividad(db, ses, {
      contacto_id: antes.contacto_id, tipo: "sistema",
      texto: `Captación: ${ESTADO_LABEL[antes.estado as Estado] ?? antes.estado} → ${ESTADO_LABEL[estado as Estado]}`,
    });
    // El embudo del contacto sigue al estado de captación.
    await db.from("contactos").update({ etapa: estado, etapa_at: new Date().toISOString() }).eq("id", antes.contacto_id).eq("tipo", "propietario");
    // Ya no es "Nuevo": la tarea automática de llamarle queda hecha.
    if (antes.estado === "nuevo") {
      await db.from("tareas").update({ hecha_at: new Date().toISOString() })
        .eq("contacto_id", antes.contacto_id).eq("creado_por", "Automático").like("titulo", "Llamar a %").is("hecha_at", null);
    }
    revalidatePath(`/panel/contactos/${antes.contacto_id}`);
  }
  revalidatePath("/panel");
  return "Guardado ✓";
}

export async function updateMensaje(_prev: string | null, form: FormData): Promise<string | null> {
  const ses = await requireSession();
  const id = String(form.get("id") ?? "");
  const estado = String(form.get("estado") ?? "");
  const notas = String(form.get("notas") ?? "").slice(0, 5000);
  if (!id || !(ESTADOS_MSG as readonly string[]).includes(estado)) return "Datos no válidos.";
  const db = supabaseAdmin();
  const { data: antes } = await db.from("mensajes").select("*").eq("id", id).maybeSingle();
  const { error } = await db.from("mensajes").update({ estado, notas: notas.trim() || null }).eq("id", id);
  if (!error && antes?.contacto_id && antes.estado !== estado) {
    await logActividad(db, ses, { contacto_id: antes.contacto_id, piso_id: antes.piso_id, tipo: "sistema", texto: `Mensaje marcado como ${estado}` });
    if (antes.estado === "nuevo") {
      await db.from("tareas").update({ hecha_at: new Date().toISOString() })
        .eq("contacto_id", antes.contacto_id).eq("creado_por", "Automático").is("hecha_at", null)
        .or("titulo.like.Responder a %,titulo.like.Concertar visita con %");
    }
  }
  if (error) {
    console.error("[panel] error al actualizar mensaje", error.code, error.message);
    return "No se ha podido guardar.";
  }
  revalidatePath("/panel/mensajes");
  return "Guardado ✓";
}
