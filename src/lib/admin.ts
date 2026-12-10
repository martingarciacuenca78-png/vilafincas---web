import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "vf_panel";
export const ESTADOS = ["nuevo", "contactado", "valoracion", "exclusiva", "descartado"] as const;
export type Estado = (typeof ESTADOS)[number];
export const ESTADO_LABEL: Record<Estado, string> = {
  nuevo: "Nuevo", contactado: "Contactado", valoracion: "Valoración", exclusiva: "Exclusiva", descartado: "Descartado",
};

/** Token de sesión derivado de la contraseña: si cambias ADMIN_PASSWORD, se cierran todas las sesiones. */
function sessionToken(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("vilafincas-panel-v1").digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function checkPassword(input: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && safeEqual(input, pw);
}

export function newSessionValue(): string | null {
  return sessionToken();
}

export async function isLoggedIn(): Promise<boolean> {
  const token = sessionToken();
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return !!token && !!value && safeEqual(value, token);
}

export { supabaseAdmin } from "./db";
