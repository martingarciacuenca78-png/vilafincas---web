import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { esc, agencyEmails, sendEmail, siteUrl } from "@/lib/email";
import { resumenBusqueda } from "@/lib/busquedas";
import { MUNICIPIOS } from "@/lib/lead";
import { EXTRAS, TIPOS_PISO } from "@/lib/pisos";
import { anotar, boton, carta, emailClientes } from "@/lib/reservas";

const lista = (v: unknown, ok: readonly string[]) => (Array.isArray(v) ? [...new Set(v.map(String))].filter((x) => ok.includes(x)) : []);
const num = (v: unknown, a: number, b: number) => { const n = Number(v); return Number.isInteger(n) && n >= a && n <= b ? n : null; };

/** Un comprador dice qué busca: ficha en el CRM, cruce con los pisos y enlace privado a su selección. */
export async function POST(request: Request) {
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return Response.json({ error: "Petición no válida." }, { status: 400 }); }
  const nombre = String(b.nombre ?? "").trim().slice(0, 120), email = String(b.email ?? "").trim().slice(0, 200), telefono = String(b.telefono ?? "").replace(/\s/g, "");
  if (String(b.web ?? "")) return Response.json({ error: "No hemos podido guardarlo." }, { status: 400 });
  if (!nombre) return Response.json({ error: "Escribe tu nombre." }, { status: 400 });
  if (!/^(\+34)?[6789]\d{8}$/.test(telefono)) return Response.json({ error: "Escribe un teléfono válido." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ error: "Escribe un email válido." }, { status: 400 });
  if (b.consentimiento !== true) return Response.json({ error: "Necesitamos tu consentimiento para avisarte." }, { status: 400 });
  const q = {
    municipios: lista(b.municipios, MUNICIPIOS), tipos: lista(b.tipos, TIPOS_PISO), extras: lista(b.extras, EXTRAS.map(([k]) => k)),
    precio_max: num(b.precio_max, 20_000, 20_000_000), habitaciones: num(b.habitaciones, 0, 10) || null, m2: num(b.m2, 10, 2000),
  };
  if (!q.municipios.length || !q.precio_max) return Response.json({ error: "Dinos al menos dónde y hasta qué precio." }, { status: 400 });
  if (!supabaseReady()) return Response.json({ error: "Las búsquedas aún no están conectadas." }, { status: 503 });

  const db = supabaseAdmin();
  const fallo = (e: { code?: string; message?: string } | null) => {
    console.error("[busco]", e?.code, e?.message);
    return Response.json({ error: "No hemos podido guardar tu búsqueda. Inténtalo de nuevo.", codigo: e?.code ?? null }, { status: 500 });
  };
  const { data: contacto, error: e1 } = await db.rpc("crm_contacto_para", { p_nombre: nombre, p_tel: telefono, p_email: email, p_tipo: "comprador", p_origen: "web-busco" });
  if (e1 || !contacto) return fallo(e1);
  const { data: fila, error: e2 } = await db.from("busquedas").insert({ contacto_id: contacto, nombre, email, ...q }).select("id,token,clave").single();
  if (e2 || !fila) return fallo(e2);

  // La ficha del CRM se rellena solo si el equipo no había apuntado ya lo que busca.
  await db.from("contactos").update({
    busca_activa: true, busca_municipios: q.municipios, busca_tipos: q.tipos, busca_precio_max: q.precio_max, busca_habitaciones: q.habitaciones, busca_m2: q.m2, busca_extras: q.extras,
  }).eq("id", contacto).eq("busca_activa", false);
  const res = resumenBusqueda({ ...q });
  await Promise.all([
    db.from("actividades").insert({ contacto_id: contacto, tipo: "sistema", autor: "Web", texto: `Pidió avisos en la web: ${res}.` }),
    anotar(db, "busqueda", `${nombre} busca: ${res}`, { contacto_id: contacto }),
  ]);
  const enlace = `${siteUrl()}/para-ti/${fila.token}`;
  await Promise.allSettled([
    agencyEmails().length ? sendEmail({ to: agencyEmails(), replyTo: email, subject: `Comprador nuevo: ${nombre} · ${q.municipios.join(", ")}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px"><p><b>${esc(nombre)}</b> · <a href="tel:${esc(telefono)}">${esc(telefono)}</a> · ${esc(email)}</p><p>${esc(res)}</p><p><a href="${siteUrl()}/panel/contactos/${contacto}">Abrir la ficha</a></p></div>` }) : false,
    emailClientes() ? sendEmail({ to: [email], replyTo: agencyEmails()[0], subject: "Activa tus avisos de pisos",
      html: carta(`<p>Hola ${esc(nombre.split(" ")[0])},</p><p>Hemos guardado lo que buscas: <b>${esc(res)}</b>.</p><p>Pulsa el botón para que te escribamos en cuanto entre un piso que encaje:</p><p>${boton(`${enlace}?k=${fila.clave}`, "Activar mis avisos")}</p>`,
        "Si no has sido tú, no hagas nada: no te escribiremos más.") }) : false,
  ]);
  return Response.json({ ok: true, token: fila.token });
}
