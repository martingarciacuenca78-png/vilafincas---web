import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { validateMensaje, type Mensaje, type Motivo } from "@/lib/mensaje";
import { notifyNewMensaje } from "@/lib/notify";
import { getPisoWeb } from "@/lib/pisos-data";

export async function POST(request: Request) {
  let body: Partial<Mensaje>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const m: Mensaje = {
    nombre: String(body.nombre ?? "").trim(), telefono: String(body.telefono ?? "").replace(/\s/g, ""),
    email: String(body.email ?? "").trim(), mensaje: String(body.mensaje ?? "").trim(),
    motivo: String(body.motivo ?? "") as Motivo, piso: body.piso ? String(body.piso).slice(0, 120) : null,
    consentimiento: body.consentimiento === true,
  };
  const error = validateMensaje(m);
  if (error) return Response.json({ error }, { status: 400 });
  if (!supabaseReady()) return Response.json({ error: "El formulario aún no está conectado." }, { status: 503 });

  const piso = m.piso ? await getPisoWeb(m.piso) : null;
  const pisoTitulo = piso ? `${piso.titulo} · ${piso.municipio}${piso.ejemplo ? " (EJEMPLO)" : ""}` : null;
  const { error: dbError } = await supabaseAdmin().from("mensajes").insert({
    nombre: m.nombre, telefono: m.telefono, email: m.email, mensaje: m.mensaje || null, motivo: m.motivo,
    piso_id: piso && !piso.ejemplo ? piso.id : null, piso_titulo: pisoTitulo, consentimiento: true,
    user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  if (dbError) {
    console.error("[contacto] error al guardar", dbError.code, dbError.message);
    return Response.json({ error: "No hemos podido enviar tu mensaje. Inténtalo de nuevo.", codigo: dbError.code ?? null }, { status: 500 });
  }
  try {
    await notifyNewMensaje(m, pisoTitulo, piso ? `/pisos/${piso.slug}` : null);
  } catch (e) {
    console.error("[contacto] aviso por email falló", e);
  }
  return Response.json({ ok: true });
}
