import { createClient } from "@supabase/supabase-js";
import { demasiadasPeticiones, ipDe, limpiarDatos, type DatosAsistente } from "@/lib/asistente";
import { scoreLead, type Lead } from "@/lib/lead";
import { notifyNewLead } from "@/lib/notify";

/** Guarda como lead (origen "asistente") los datos recogidos por el chat, solo con consentimiento. */
export async function POST(request: Request) {
  if (demasiadasPeticiones(`lead:${ipDe(request)}`, 5)) {
    return Response.json({ error: "Demasiados envíos. Espera unos minutos." }, { status: 429 });
  }
  let body: { datos?: unknown; consentimiento?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  if (body.consentimiento !== true) return Response.json({ error: "Necesitamos tu consentimiento para guardar tus datos." }, { status: 400 });
  const r = limpiarDatos(body.datos);
  if ("error" in r) return Response.json({ error: r.error }, { status: 400 });
  const d: DatosAsistente = r.datos;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "No hemos podido guardar tus datos." }, { status: 503 });

  // Misma forma que los contactos del formulario, para que el panel y el aviso funcionen igual.
  const lead: Lead = {
    tipo: d.tipo, municipio: d.municipio, cp: d.cp ?? "", plazo: d.plazo, anunciada: d.anunciada,
    nombre: d.nombre, telefono: d.telefono, email: d.email ?? "", consentimiento: true,
  };
  const puntuacion = scoreLead(lead);
  const notas = [d.metros ? `Metros: ${d.metros} m².` : "Metros: no los sabe.", d.resumen && `Resumen del chat: ${d.resumen}`]
    .filter(Boolean).join("\n");

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await supabase.from("leads").insert({
    ...lead, puntuacion, notas, origen: "asistente",
    user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  if (error) {
    console.error("[asistente] error al guardar", error.code, error.message);
    return Response.json({ error: "No hemos podido guardar tus datos. Inténtalo de nuevo." }, { status: 500 });
  }
  try {
    await notifyNewLead(lead, puntuacion, { origen: "Asistente IA (chat)", metros: d.metros, resumen: d.resumen });
  } catch (e) {
    console.error("[asistente] aviso por email falló", e);
  }
  return Response.json({ ok: true });
}
