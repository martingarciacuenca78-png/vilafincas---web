import { createClient } from "@supabase/supabase-js";
import { scoreLead, validateLead, type Lead } from "@/lib/lead";

export async function POST(request: Request) {
  let body: Partial<Lead>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const lead: Lead = {
    tipo: String(body.tipo ?? ""), municipio: String(body.municipio ?? ""), cp: String(body.cp ?? "").trim(),
    plazo: String(body.plazo ?? ""), anunciada: String(body.anunciada ?? ""), nombre: String(body.nombre ?? "").trim(),
    telefono: String(body.telefono ?? "").replace(/\s/g, ""), email: String(body.email ?? "").trim(),
    consentimiento: body.consentimiento === true,
  };
  const error = validateLead(lead);
  if (error) return Response.json({ error }, { status: 400 });

  const url = process.env.SUPABASE_URL;
  // Clave secreta nueva (sb_secret_…) o, como alternativa, la service_role heredada.
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.warn("[leads] Supabase no configurado; lead no guardado");
    return Response.json({ error: "El formulario aún no está conectado." }, { status: 503 });
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { error: dbError } = await supabase.from("leads").insert({
    ...lead,
    puntuacion: scoreLead(lead),
    origen: "landing-vender",
    user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  if (dbError) {
    console.error("[leads] error al guardar", dbError.code, dbError.message);
    // El código (p. ej. 42501, PGRST205) ayuda a diagnosticar sin exponer datos.
    return Response.json({ error: "No hemos podido guardar tus datos. Inténtalo de nuevo.", codigo: dbError.code ?? null }, { status: 500 });
  }
  // Próximos pasos: aviso a la agencia, confirmación por email/WhatsApp y evento Lead en Meta Conversions API.
  return Response.json({ ok: true });
}
