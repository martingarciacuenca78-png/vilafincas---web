import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { agencyEmails, esc, sendEmail } from "@/lib/email";
import { codigoValido, recomendadorPorCodigo, registrarReferido } from "@/lib/referidos";

const NECESIDADES = { vender: ["Vender una vivienda", "propietario"], comprar: ["Comprar una vivienda", "comprador"], otro: ["Otra consulta", "otro"] } as const;

/** Formulario corto de la página /r/<codigo>: «que me llamen», recomendado por alguien. */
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
  const mensaje = String(b.mensaje ?? "").trim().slice(0, 1500);
  const nec = String(b.necesidad ?? "") as keyof typeof NECESIDADES;
  if (!nombre || nombre.length > 120) return Response.json({ error: "Escribe tu nombre." }, { status: 400 });
  if (!/^(\+34)?[6789]\d{8}$/.test(telefono)) return Response.json({ error: "Escribe un teléfono válido." }, { status: 400 });
  if (email && (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200)) return Response.json({ error: "Revisa el email." }, { status: 400 });
  if (!(nec in NECESIDADES)) return Response.json({ error: "Dinos qué necesitas." }, { status: 400 });
  if (b.consentimiento !== true) return Response.json({ error: "Necesitamos tu consentimiento para contactarte." }, { status: 400 });
  if (!supabaseReady()) return Response.json({ error: "El formulario aún no está conectado." }, { status: 503 });

  const db = supabaseAdmin();
  const codigo = codigoValido(b.ref);
  const rec = codigo ? await recomendadorPorCodigo(db, codigo) : null;
  const tel = telefono.replace(/^\+?34/, "");
  const { data: previa } = await db.from("contactos").select("id").eq("telefono", tel).limit(1);
  const [etiqueta, tipo] = NECESIDADES[nec];
  const { data: contactoId, error } = await db.rpc("crm_contacto_para", {
    p_nombre: nombre, p_tel: telefono, p_email: email, p_tipo: tipo, p_origen: rec ? `referido:${rec.codigo}` : "referido",
  });
  if (error || !contactoId) {
    console.error("[referido] guardar", error?.code, error?.message);
    return Response.json({ error: "No hemos podido guardar tus datos. Inténtalo de nuevo.", codigo: error?.code ?? null }, { status: 500 });
  }
  const quien = rec ? ` (recomendado por ${rec.nombre})` : "";
  await db.from("actividades").insert({
    contacto_id: contactoId, tipo: "sistema", autor: "Web",
    texto: `Pide que le llamemos${quien}: ${etiqueta}.${mensaje ? ` «${mensaje}»` : ""} Acepta que le contactemos.`,
  });
  await db.from("tareas").insert({
    contacto_id: contactoId, titulo: `Llamar a ${nombre}${quien}`, detalle: `${etiqueta}${mensaje ? `: ${mensaje}` : ""}`,
    vence_at: new Date(Date.now() + 2 * 3_600_000).toISOString(), prioridad: nec === "vender" ? "alta" : "normal", creado_por: "Automático",
  });
  if (rec) await registrarReferido(db, rec, contactoId as string, "formulario", !!previa?.length);

  const to = agencyEmails();
  if (to.length) {
    try {
      await sendEmail({
        to, replyTo: email || undefined,
        subject: `🤝 Recomendación${rec ? ` de ${rec.nombre}` : ""}: ${nombre} · ${etiqueta}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 12px">Nuevo contacto recomendado${esc(quien)}</h2>
<p><b>${esc(nombre)}</b> · ${esc(telefono)}${email ? ` · ${esc(email)}` : ""}</p><p>${esc(etiqueta)}${mensaje ? `: «${esc(mensaje)}»` : ""}</p>
<p><a href="tel:+34${esc(tel)}">Llamar ahora</a> · <a href="https://wa.me/34${esc(tel)}">WhatsApp</a></p></div>`,
      });
    } catch (e) {
      console.error("[referido] aviso por email falló", e);
    }
  }
  return Response.json({ ok: true });
}
