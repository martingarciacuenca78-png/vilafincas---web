import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { asegurarRecomendador, enlaceReferido, textoCompartir } from "@/lib/referidos";

/**
 * Alta pública en el programa de referidos (/recomienda): crea la ficha y su enlace personal.
 * Si el teléfono o el email ya estaban en el CRM no devolvemos el enlace (podría ser de otra persona):
 * se crea una tarea para que la agencia se lo envíe por WhatsApp.
 */
export async function POST(request: Request) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const nombre = String(b.nombre ?? "").trim();
  const telefono = String(b.telefono ?? "").replace(/\s/g, "");
  const email = String(b.email ?? "").trim();
  if (!nombre || nombre.length > 120) return Response.json({ error: "Escribe tu nombre." }, { status: 400 });
  if (!/^(\+34)?[6789]\d{8}$/.test(telefono)) return Response.json({ error: "Escribe un teléfono válido." }, { status: 400 });
  if (email && (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200)) return Response.json({ error: "Revisa el email." }, { status: 400 });
  if (b.consentimiento !== true) return Response.json({ error: "Necesitas aceptar las condiciones y la política de privacidad." }, { status: 400 });
  if (!supabaseReady()) return Response.json({ error: "El programa aún no está activo." }, { status: 503 });

  const db = supabaseAdmin();
  const tel = telefono.replace(/^\+?34/, "");
  let q = db.from("contactos").select("id,nombre").eq("telefono", tel).limit(1);
  if (email) q = db.from("contactos").select("id,nombre").or(`telefono.eq.${tel},email.ilike.${email.replace(/[,()*%_\\]/g, "")}`).limit(1);
  const { data: previa, error: e1 } = await q;
  if (e1) {
    console.error("[recomienda] buscar", e1.code, e1.message);
    return Response.json({ error: "No hemos podido darte de alta. Inténtalo de nuevo." }, { status: 500 });
  }
  if (previa?.length) {
    const id = previa[0].id as string;
    await db.from("actividades").insert({ contacto_id: id, tipo: "sistema", autor: "Web", texto: `Quiere recomendarnos: pidió su enlace personal en la web (como «${nombre}»).` });
    await db.from("tareas").insert({
      contacto_id: id, titulo: `Enviar su enlace de recomendar a ${nombre}`, detalle: "Lo pidió en /recomienda. Ábrelo desde su ficha: «Programa de referidos».",
      vence_at: new Date(Date.now() + 4 * 3_600_000).toISOString(), prioridad: "normal", creado_por: "Automático",
    });
    return Response.json({ ok: true, enlace: null });
  }

  const { data: contactoId, error } = await db.rpc("crm_contacto_para", { p_nombre: nombre, p_tel: telefono, p_email: email, p_tipo: "colaborador", p_origen: "referidos-web" });
  if (error || !contactoId) {
    console.error("[recomienda] ficha", error?.code, error?.message);
    return Response.json({ error: "No hemos podido darte de alta. Inténtalo de nuevo." }, { status: 500 });
  }
  const codigo = await asegurarRecomendador(db, contactoId as string, "Web");
  if (!codigo) return Response.json({ error: "No hemos podido crear tu enlace. Inténtalo de nuevo." }, { status: 500 });
  await db.from("actividades").insert({ contacto_id: contactoId, tipo: "sistema", autor: "Web", texto: "Se ha apuntado al programa de referidos desde la web y tiene su enlace personal. Acepta las condiciones y la política de privacidad." });
  return Response.json({ ok: true, enlace: enlaceReferido(codigo), texto: textoCompartir(codigo) });
}

