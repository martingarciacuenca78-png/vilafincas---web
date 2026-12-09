"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ESTADOS_MSG } from "@/lib/mensaje";
import { ESTADOS, SESSION_COOKIE, checkPassword, isLoggedIn, newSessionValue, supabaseAdmin } from "@/lib/admin";

export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  if (!process.env.ADMIN_PASSWORD) return "El panel aún no tiene contraseña configurada (ADMIN_PASSWORD).";
  if (!checkPassword(String(form.get("password") ?? ""))) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos a ciegas
    return "Contraseña incorrecta.";
  }
  (await cookies()).set(SESSION_COOKIE, newSessionValue()!, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/panel", maxAge: 60 * 60 * 24 * 30,
  });
  // El formulario hace una navegación completa a /panel al recibir "ok".
  return "ok";
}

export async function logout() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/panel" });
  redirect("/panel/entrar");
}

export async function updateLead(_prev: string | null, form: FormData): Promise<string | null> {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const id = String(form.get("id") ?? "");
  const estado = String(form.get("estado") ?? "");
  const notas = String(form.get("notas") ?? "").slice(0, 5000);
  if (!id || !(ESTADOS as readonly string[]).includes(estado)) return "Datos no válidos.";
  const { error } = await supabaseAdmin().from("leads").update({ estado, notas: notas.trim() || null }).eq("id", id);
  if (error) {
    console.error("[panel] error al actualizar", error.code, error.message);
    return "No se ha podido guardar.";
  }
  revalidatePath("/panel");
  return "Guardado ✓";
}

export async function updateMensaje(_prev: string | null, form: FormData): Promise<string | null> {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
  const id = String(form.get("id") ?? "");
  const estado = String(form.get("estado") ?? "");
  const notas = String(form.get("notas") ?? "").slice(0, 5000);
  if (!id || !(ESTADOS_MSG as readonly string[]).includes(estado)) return "Datos no válidos.";
  const { error } = await supabaseAdmin().from("mensajes").update({ estado, notas: notas.trim() || null }).eq("id", id);
  if (error) {
    console.error("[panel] error al actualizar mensaje", error.code, error.message);
    return "No se ha podido guardar.";
  }
  revalidatePath("/panel/mensajes");
  return "Guardado ✓";
}
