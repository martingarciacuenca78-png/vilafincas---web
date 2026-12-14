import { supabaseAdmin, supabaseReady } from "@/lib/db";

/** Cuenta una visita al anuncio de un piso (lo llama la ficha pública). Sirve para el informe al propietario. */
export async function POST(request: Request) {
  const ua = request.headers.get("user-agent") ?? "";
  if (!supabaseReady() || /bot|crawl|spider|preview|headless|lighthouse/i.test(ua)) return new Response(null, { status: 204 });
  let id: unknown = null;
  try {
    id = (await request.json())?.id;
  } catch {}
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 204 });
  const { error } = await supabaseAdmin().rpc("sumar_vista", { p_piso: id });
  if (error && error.code !== "PGRST202" && error.code !== "42883") console.error("[vista]", error.code, error.message);
  return new Response(null, { status: 204 });
}
