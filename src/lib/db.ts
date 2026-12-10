import { createClient } from "@supabase/supabase-js";

/** Cliente de Supabase con la clave secreta. Solo en el servidor. */
export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase no configurado");
  return createClient(url, key, { auth: { persistSession: false } });
}

export const supabaseReady = () =>
  !!process.env.SUPABASE_URL && !!(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY);
