import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "./db";

export const SESSION_COOKIE = "vf_panel";
export const ESTADOS = ["nuevo", "contactado", "valoracion", "exclusiva", "descartado"] as const;
export type Estado = (typeof ESTADOS)[number];
export const ESTADO_LABEL: Record<Estado, string> = {
  nuevo: "Nuevo", contactado: "Contactado", valoracion: "Valoración", exclusiva: "Exclusiva", descartado: "Descartado",
};

/** Quién está usando el panel. id "admin" = entrada con la contraseña general (ADMIN_PASSWORD). */
export type Sesion = { id: string; nombre: string; rol: "admin" | "agente"; usuarioId: string | null };
const ADMIN: Sesion = { id: "admin", nombre: "Administrador", rol: "admin", usuarioId: null };
const DURACION = 60 * 60 * 24 * 30; // 30 días

/** Clave para firmar las sesiones: SESSION_SECRET o, si no existe, la contraseña general. */
function secret(): string | null {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || null;
}
const firma = (s: string, payload: string) => createHmac("sha256", s).update(`vf-panel-v2|${payload}`).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function checkPassword(input: string): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  return !!pw && safeEqual(input, pw);
}

/** Valor de la cookie de sesión para un usuario (o "admin"). */
export function newSessionValue(id: string): string | null {
  const s = secret();
  if (!s) return null;
  const payload = `${id}.${Math.floor(Date.now() / 1000) + DURACION}`;
  return `${payload}.${firma(s, payload)}`;
}
export const SESSION_MAX_AGE = DURACION;

/* ---------- Contraseñas del equipo (scrypt) ---------- */
export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString("base64url");
  return `scrypt$${salt}$${scryptSync(pw, salt, 32).toString("base64url")}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [alg, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  return safeEqual(scryptSync(pw, salt, 32).toString("base64url"), hash);
}

/** Sesión actual (una consulta por petición como mucho). */
export const getSession = cache(async (): Promise<Sesion | null> => {
  const s = secret();
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!s || !value) return null;
  await io(); // lo que sigue usa la hora actual: siempre en la petición, nunca en la versión pre-generada
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  if (!safeEqual(sig, firma(s, `${id}.${exp}`)) || Number(exp) < Date.now() / 1000) return null;
  if (id === "admin") return ADMIN;
  // Usuario del equipo: comprobamos que sigue activo (si se desactiva, pierde el acceso al momento).
  const { data } = await supabaseAdmin().from("usuarios").select("id,nombre,rol,activo").eq("id", id).maybeSingle();
  if (!data || !data.activo) return null;
  return { id: data.id, nombre: data.nombre, rol: data.rol, usuarioId: data.id };
});

export async function isLoggedIn(): Promise<boolean> {
  return !!(await getSession());
}

/** Para páginas y acciones del panel: devuelve la sesión o manda a la pantalla de entrada. */
export async function requireSession(): Promise<Sesion> {
  const s = await getSession();
  if (!s) redirect("/panel/entrar");
  return s;
}

export { supabaseAdmin } from "./db";
