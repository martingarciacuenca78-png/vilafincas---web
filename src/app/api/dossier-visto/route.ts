import { isLoggedIn } from "@/lib/admin";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { tokenValido } from "@/lib/dossier";

const SEIS_HORAS = 6 * 3600_000;

/**
 * El propietario ha abierto su dossier: se cuenta y, como mucho una vez cada 6 horas, se apunta en su historial
 * con una tarea para llamarle (es el mejor momento). Si lo abre alguien del equipo con sesión iniciada, no cuenta.
 */
export async function POST(request: Request) {
  const ua = request.headers.get("user-agent") ?? "";
  if (!supabaseReady() || /bot|crawl|spider|preview|headless|lighthouse/i.test(ua)) return new Response(null, { status: 204 });
  if (await isLoggedIn()) return new Response(null, { status: 204 });
  let token: unknown = null;
  try { token = (await request.json())?.token; } catch {}
  if (typeof token !== "string" || !tokenValido(token)) return new Response(null, { status: 204 });
  const db = supabaseAdmin();
  const { data: d } = await db.from("dossiers").select("id,contacto_id,aperturas,abierto_at").eq("token", token).maybeSingle();
  if (!d) return new Response(null, { status: 204 });
  const ahora = new Date();
  const avisar = !d.abierto_at || ahora.getTime() - new Date(d.abierto_at).getTime() > SEIS_HORAS;
  await db.from("dossiers").update({ aperturas: (d.aperturas ?? 0) + 1, abierto_at: ahora.toISOString() }).eq("id", d.id);
  if (avisar) {
    const { data: c } = await db.from("contactos").select("nombre").eq("id", d.contacto_id).maybeSingle();
    const primera = !d.abierto_at;
    await db.from("actividades").insert({
      contacto_id: d.contacto_id, tipo: "sistema", autor: "Dossier",
      texto: primera ? "Ha abierto el dossier de captación por primera vez." : "Ha vuelto a abrir el dossier de captación.",
    });
    await db.from("tareas").insert({
      contacto_id: d.contacto_id, titulo: `Llamar a ${c?.nombre ?? "propietario"}: está mirando el dossier`,
      vence_at: new Date(ahora.getTime() + 3600_000).toISOString(), prioridad: "alta", creado_por: "Automático",
    });
    await db.from("contactos").update({ ultima_actividad_at: ahora.toISOString() }).eq("id", d.contacto_id);
  }
  return new Response(null, { status: 204 });
}
