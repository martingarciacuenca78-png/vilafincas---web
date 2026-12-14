"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { RELACIONES, type Relacion } from "@/lib/cruce";
import { EXTRAS, TIPOS_PISO } from "@/lib/pisos";
import { ESTADOS, hashPassword, requireSession, supabaseAdmin, verifyPassword } from "@/lib/admin";
import {
  ESTADOS_CITA, RESULTADOS, TIPOS_ACT_MANUAL, TIPOS_CITA, TIPOS_CONTACTO, embudoDe, etapaLabel, etapasDe, isoToMadridLocal, logActividad,
  madridToISO, normTel, type TipoAct,
} from "@/lib/crm";

export type Res = { ok?: string; error?: string } | null;

const txt = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

function refreshContacto(id?: string | null) {
  revalidatePath("/panel/hoy");
  revalidatePath("/panel/contactos");
  if (id) revalidatePath(`/panel/contactos/${id}`);
}

/* ================= Contactos ================= */

function datosContacto(f: FormData) {
  const tipo = String(f.get("tipo") ?? "");
  const etiquetas = String(f.get("etiquetas") ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 15);
  return {
    nombre: txt(f, "nombre", 120),
    telefono: normTel(String(f.get("telefono") ?? "")),
    email: txt(f, "email", 200)?.toLowerCase() ?? null,
    tipo: tipo in TIPOS_CONTACTO ? tipo : "otro",
    asignado_a: uuid(f.get("asignado_a")),
    etiquetas,
    notas: txt(f, "notas", 5000),
    valor_estimado: (() => {
      const n = parseInt(String(f.get("valor_estimado") ?? "").replace(/[.\s€]/g, ""), 10);
      return Number.isFinite(n) && n >= 0 ? n : null;
    })(),
  };
}

export async function crearContacto(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const d = datosContacto(f);
  if (!d.nombre) return { error: "Escribe el nombre." };
  if (!d.telefono && !d.email) return { error: "Pon al menos un teléfono o un email." };
  if (d.email && !/^[^\s,()]+@[^\s,()]+\.[^\s,()]+$/.test(d.email)) return { error: "El email no es válido." };
  if (d.telefono && !/^\+?\d{6,15}$/.test(d.telefono)) return { error: "El teléfono no es válido." };
  const db = supabaseAdmin();
  // Evitar duplicados: si ya existe alguien con ese teléfono o email, abrimos su ficha.
  const filtros = [d.telefono && `telefono.eq.${d.telefono}`, d.email && `email.ilike.${d.email}`].filter(Boolean).join(",");
  const { data: dup } = await db.from("contactos").select("id,nombre").or(filtros).limit(1).maybeSingle();
  if (dup) return { error: `Ya existe: ${dup.nombre}. Búscalo en Contactos.` };
  const { data, error } = await db.from("contactos")
    .insert({ ...d, asignado_a: d.asignado_a ?? ses.usuarioId, origen: txt(f, "origen", 60) ?? "manual" })
    .select("id").single();
  if (error) {
    console.error("[crm] crear contacto", error.code, error.message);
    return { error: "No se ha podido guardar." };
  }
  await logActividad(db, ses, { contacto_id: data.id, tipo: "sistema", texto: `Ficha creada por ${ses.nombre}` });
  refreshContacto();
  redirect(`/panel/contactos/${data.id}`);
}

export async function actualizarContacto(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  const d = datosContacto(f);
  if (!id || !d.nombre) return { error: "Escribe el nombre." };
  const db = supabaseAdmin();
  const { data: antes } = await db.from("contactos").select("asignado_a,tipo").eq("id", id).single();
  const { error } = await db.from("contactos").update({ ...d, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "No se ha podido guardar." };
  if (antes && antes.asignado_a !== d.asignado_a) {
    const { data: u } = d.asignado_a ? await db.from("usuarios").select("nombre").eq("id", d.asignado_a).single() : { data: null };
    await logActividad(db, ses, { contacto_id: id, tipo: "sistema", texto: u ? `Asignado a ${u.nombre}` : "Sin asignar" });
  }
  refreshContacto(id);
  return { ok: "Guardado ✓" };
}

export async function borrarContacto(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  if (!id || ses.rol !== "admin") return;
  await supabaseAdmin().from("contactos").delete().eq("id", id);
  refreshContacto();
  redirect("/panel/contactos");
}

/* ================= Historial ================= */

export async function registrarActividad(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const contacto_id = uuid(f.get("contacto_id"));
  const tipo = String(f.get("tipo") ?? "");
  const resultado = String(f.get("resultado") ?? "");
  const texto = txt(f, "texto", 5000);
  if (!contacto_id || !(TIPOS_ACT_MANUAL as readonly string[]).includes(tipo)) return { error: "Datos no válidos." };
  if (!texto && !resultado) return { error: "Escribe qué ha pasado o elige un resultado." };
  const db = supabaseAdmin();
  const ok = await logActividad(db, ses, {
    contacto_id, tipo: tipo as (typeof TIPOS_ACT_MANUAL)[number], texto,
    resultado: (RESULTADOS as readonly string[]).includes(resultado) ? resultado : null, piso_id: uuid(f.get("piso_id")),
  });
  if (!ok) return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0006_crm.sql?" };

  // Recordatorio de seguimiento opcional ("volver a llamar en 2 días").
  const dias = Number(f.get("seguimiento") ?? 0);
  if (dias > 0 && dias <= 90) {
    // Ese día a las 10:00 (hora de Madrid).
    const vence = new Date(madridToISO(`${isoToMadridLocal(new Date(Date.now() + dias * 86_400_000).toISOString()).slice(0, 10)}T10:00`)!);
    const { data: c } = await db.from("contactos").select("nombre,asignado_a").eq("id", contacto_id).single();
    await db.from("tareas").insert({
      contacto_id, titulo: `Seguimiento: ${c?.nombre ?? "contacto"}`, detalle: texto, vence_at: vence.toISOString(),
      asignado_a: c?.asignado_a ?? ses.usuarioId, creado_por: ses.nombre,
    });
  }
  refreshContacto(contacto_id);
  return { ok: dias > 0 ? "Apuntado ✓ y recordatorio creado" : "Apuntado ✓" };
}

export async function borrarActividad(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  const db = supabaseAdmin();
  const { data } = await db.from("actividades").select("contacto_id,usuario_id,tipo").eq("id", id).single();
  // Cada uno puede borrar lo suyo; el administrador, cualquier cosa.
  if (!data || data.tipo === "sistema" || (ses.rol !== "admin" && data.usuario_id !== ses.usuarioId)) return;
  await db.from("actividades").delete().eq("id", id);
  refreshContacto(data.contacto_id);
}

/* ================= Tareas ================= */

export async function crearTarea(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const titulo = txt(f, "titulo", 200);
  const vence = madridToISO(String(f.get("vence") ?? ""));
  if (!titulo) return { error: "Escribe la tarea." };
  if (!vence) return { error: "Elige fecha y hora." };
  const contacto_id = uuid(f.get("contacto_id"));
  const asignado = String(f.get("asignado_a") ?? "");
  const { error } = await supabaseAdmin().from("tareas").insert({
    titulo, vence_at: vence, contacto_id, piso_id: uuid(f.get("piso_id")), detalle: txt(f, "detalle", 2000),
    prioridad: f.get("prioridad") === "alta" ? "alta" : "normal",
    asignado_a: f.has("asignado_a") ? uuid(asignado) : ses.usuarioId, creado_por: ses.nombre,
  });
  if (error) {
    console.error("[crm] crear tarea", error.code, error.message);
    return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0006_crm.sql?" };
  }
  refreshContacto(contacto_id);
  return { ok: "Tarea creada ✓" };
}

export async function completarTarea(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  const db = supabaseAdmin();
  const hecha = f.get("deshacer") ? null : new Date().toISOString();
  const { data } = await db.from("tareas").update({ hecha_at: hecha }).eq("id", id).select("contacto_id,titulo").single();
  if (data?.contacto_id && hecha) await logActividad(db, ses, { contacto_id: data.contacto_id, tipo: "sistema", texto: `Tarea hecha: ${data.titulo}` });
  refreshContacto(data?.contacto_id);
}

export async function posponerTarea(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  const dias = Math.min(Math.max(Number(f.get("dias") ?? 1), 0), 30);
  if (!id) return;
  const db = supabaseAdmin();
  const { data } = await db.from("tareas").select("vence_at,contacto_id").eq("id", id).single();
  if (!data) return;
  // Desde ahora si ya estaba vencida; si no, desde su fecha.
  const base = Math.max(Date.now(), new Date(data.vence_at).getTime());
  await db.from("tareas").update({ vence_at: new Date(base + dias * 86_400_000).toISOString() }).eq("id", id);
  refreshContacto(data.contacto_id);
}

export async function borrarTarea(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  const { data } = await supabaseAdmin().from("tareas").delete().eq("id", id).select("contacto_id").single();
  refreshContacto(data?.contacto_id);
}

/* ================= Equipo ================= */

export async function crearUsuario(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  if (ses.rol !== "admin") return { error: "Solo un administrador puede añadir personas." };
  const nombre = txt(f, "nombre", 80);
  const email = txt(f, "email", 200)?.toLowerCase();
  const pw = String(f.get("password") ?? "");
  if (!nombre || !email || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Escribe nombre y email." };
  if (pw.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };
  const { error } = await supabaseAdmin().from("usuarios").insert({
    nombre, email, pass_hash: hashPassword(pw), rol: f.get("rol") === "admin" ? "admin" : "agente",
  });
  if (error) return { error: error.code === "23505" ? "Ya hay una persona con ese email." : "No se ha podido guardar. ¿Has ejecutado el SQL 0006_crm.sql?" };
  revalidatePath("/panel/equipo");
  return { ok: `${nombre} ya puede entrar con su email y esa contraseña ✓` };
}

export async function editarUsuario(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  if (ses.rol !== "admin") return { error: "Solo un administrador." };
  const id = uuid(f.get("id"));
  if (!id) return { error: "Datos no válidos." };
  const cambios: Record<string, unknown> = {
    rol: f.get("rol") === "admin" ? "admin" : "agente",
    activo: f.get("activo") === "on",
  };
  const pw = String(f.get("password") ?? "");
  if (pw) {
    if (pw.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };
    cambios.pass_hash = hashPassword(pw);
  }
  if (id === ses.usuarioId && (!cambios.activo || cambios.rol !== "admin")) return { error: "No puedes quitarte a ti mismo el acceso de administrador." };
  const { error } = await supabaseAdmin().from("usuarios").update(cambios).eq("id", id);
  if (error) return { error: "No se ha podido guardar." };
  revalidatePath("/panel/equipo");
  return { ok: pw ? "Guardado ✓ (contraseña cambiada)" : "Guardado ✓" };
}

export async function cambiarMiPassword(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  if (!ses.usuarioId) return { error: "La contraseña general se cambia en Vercel (ADMIN_PASSWORD)." };
  const actual = String(f.get("actual") ?? "");
  const nueva = String(f.get("nueva") ?? "");
  if (nueva.length < 8) return { error: "La nueva contraseña debe tener al menos 8 caracteres." };
  const db = supabaseAdmin();
  const { data } = await db.from("usuarios").select("pass_hash").eq("id", ses.usuarioId).single();
  if (!data || !verifyPassword(actual, data.pass_hash)) return { error: "La contraseña actual no es correcta." };
  await db.from("usuarios").update({ pass_hash: hashPassword(nueva) }).eq("id", ses.usuarioId);
  return { ok: "Contraseña cambiada ✓" };
}

/* ================= Embudo ================= */

export async function moverEtapa(contactoId: string, etapa: string): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(contactoId);
  if (!id) return { error: "Datos no válidos." };
  const db = supabaseAdmin();
  const { data: c } = await db.from("contactos").select("tipo,etapa,nombre").eq("id", id).single();
  if (!c) return { error: "No existe." };
  if (!etapasDe(embudoDe(c.tipo)).some((e) => e.id === etapa)) return { error: "Etapa no válida." };
  if (c.etapa === etapa) return { ok: "" };
  const { error } = await db.from("contactos").update({ etapa, etapa_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "No se ha podido mover. ¿Has ejecutado el SQL 0007?" };
  await logActividad(db, ses, { contacto_id: id, tipo: "sistema", texto: `Embudo: ${etapaLabel(c.tipo, c.etapa)} → ${etapaLabel(c.tipo, etapa)}` });
  // Propietarios: la petición de valoración sigue el mismo estado (lo usan los emails de seguimiento).
  if (c.tipo === "propietario" && (ESTADOS as readonly string[]).includes(etapa)) {
    await db.from("leads").update({ estado: etapa }).eq("contacto_id", id);
  }
  if (c.etapa === "nuevo") {
    await db.from("tareas").update({ hecha_at: new Date().toISOString() })
      .eq("contacto_id", id).eq("creado_por", "Automático").is("hecha_at", null);
  }
  revalidatePath("/panel/embudo");
  revalidatePath("/panel");
  refreshContacto(id);
  return { ok: "Movido ✓" };
}

export async function cambiarEtapaForm(f: FormData) {
  await moverEtapa(String(f.get("id") ?? ""), String(f.get("etapa") ?? ""));
}

/* ================= Agenda ================= */

function refreshAgenda(contactoId?: string | null) {
  revalidatePath("/panel/agenda");
  revalidatePath("/panel/hoy");
  if (contactoId) revalidatePath(`/panel/contactos/${contactoId}`);
}

export async function crearCita(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const tipo = String(f.get("tipo") ?? "visita");
  const inicio = madridToISO(String(f.get("inicio") ?? ""));
  const minutos = Math.min(Math.max(Number(f.get("duracion") ?? 30) || 30, 10), 600);
  if (!inicio) return { error: "Elige día y hora." };
  if (!(tipo in TIPOS_CITA)) return { error: "Tipo no válido." };
  const db = supabaseAdmin();
  const contacto_id = uuid(f.get("contacto_id"));
  const piso_id = uuid(f.get("piso_id"));
  let titulo = txt(f, "titulo", 200);
  if (!titulo) {
    // Título automático: "Visita · Ana López · Piso en el centro"
    const [{ data: c }, { data: p }] = await Promise.all([
      contacto_id ? db.from("contactos").select("nombre").eq("id", contacto_id).single() : Promise.resolve({ data: null }),
      piso_id ? db.from("pisos").select("titulo").eq("id", piso_id).single() : Promise.resolve({ data: null }),
    ]);
    titulo = [TIPOS_CITA[tipo as keyof typeof TIPOS_CITA].label, c?.nombre, p?.titulo].filter(Boolean).join(" · ");
  }
  const usuario = String(f.get("usuario_id") ?? "");
  const { error } = await db.from("citas").insert({
    tipo, titulo, contacto_id, piso_id, inicio_at: inicio, fin_at: new Date(new Date(inicio).getTime() + minutos * 60000).toISOString(),
    lugar: txt(f, "lugar", 200), notas: txt(f, "notas", 2000),
    usuario_id: f.has("usuario_id") ? uuid(usuario) : ses.usuarioId, creado_por: ses.nombre,
  });
  if (error) {
    console.error("[crm] crear cita", error.code, error.message);
    return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0007_agenda_embudo.sql?" };
  }
  if (contacto_id) {
    await logActividad(db, ses, { contacto_id, piso_id, tipo: "sistema", texto: `Cita programada: ${titulo} (${isoToMadridLocal(inicio).replace("T", " a las ")})` });
  }
  refreshAgenda(contacto_id);
  return { ok: "Cita guardada ✓" };
}

export async function estadoCita(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  const estado = String(f.get("estado") ?? "");
  if (!id || !(estado in ESTADOS_CITA)) return;
  const db = supabaseAdmin();
  const { data: c } = await db.from("citas").update({ estado }).eq("id", id).select("contacto_id,piso_id,tipo,titulo").single();
  // La opinión del comprador en una visita hecha sale (sin su nombre) en el informe al propietario.
  const opinion = estado === "hecha" && c?.tipo === "visita" ? txt(f, "comentario", 2000) : null;
  if (opinion) await db.from("citas").update({ opinion }).eq("id", id);
  if (c?.contacto_id && estado !== "pendiente") {
    const tipoAct: TipoAct = c.tipo === "visita" ? "visita" : c.tipo === "valoracion" || c.tipo === "captacion" ? "valoracion" : "reunion";
    const comentario = txt(f, "comentario", 2000);
    await logActividad(db, ses, {
      contacto_id: c.contacto_id, piso_id: c.piso_id, tipo: estado === "hecha" ? tipoAct : "sistema",
      resultado: estado === "hecha" ? null : ESTADOS_CITA[estado as keyof typeof ESTADOS_CITA],
      texto: comentario ? `${c.titulo} — ${comentario}` : c.titulo,
    });
    // Tras una visita hecha, el comprador pasa a "Visita hecha" si aún estaba antes.
    if (estado === "hecha" && c.tipo === "visita") {
      const { data: k } = await db.from("contactos").select("tipo,etapa").eq("id", c.contacto_id).single();
      if (k && k.tipo !== "propietario" && (k.etapa === "nuevo" || k.etapa === "contactado")) await moverEtapa(c.contacto_id, "visita");
    }
  }
  refreshAgenda(c?.contacto_id);
}

export async function moverCita(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  const inicio = madridToISO(String(f.get("inicio") ?? ""));
  if (!id || !inicio) return;
  const db = supabaseAdmin();
  const { data: c } = await db.from("citas").select("inicio_at,fin_at,contacto_id").eq("id", id).single();
  if (!c) return;
  const dur = new Date(c.fin_at).getTime() - new Date(c.inicio_at).getTime();
  await db.from("citas").update({ inicio_at: inicio, fin_at: new Date(new Date(inicio).getTime() + dur).toISOString(), estado: "pendiente" }).eq("id", id);
  refreshAgenda(c.contacto_id);
}

export async function borrarCita(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  const { data } = await supabaseAdmin().from("citas").delete().eq("id", id).select("contacto_id").single();
  refreshAgenda(data?.contacto_id);
}

export async function nuevoEnlaceCalendario() {
  const ses = await requireSession();
  if (!ses.usuarioId) return;
  await supabaseAdmin().from("usuarios").update({ cal_token: crypto.randomUUID() }).eq("id", ses.usuarioId);
  revalidatePath("/panel/agenda");
}

/* ================= Compradores: qué buscan y pisos ================= */

export async function guardarBusqueda(_prev: Res, f: FormData): Promise<Res> {
  await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return { error: "Datos no válidos." };
  const num = (k: string) => {
    const n = parseInt(String(f.get(k) ?? "").replace(/[.\s€]/g, ""), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const municipios = String(f.get("busca_municipios") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20);
  const tipos = f.getAll("busca_tipos").map(String).filter((t) => (TIPOS_PISO as readonly string[]).includes(t));
  const extras = f.getAll("busca_extras").map(String).filter((x) => EXTRAS.some(([k]) => k === x));
  const { error } = await supabaseAdmin().from("contactos").update({
    busca_activa: f.get("busca_activa") === "on", busca_municipios: municipios, busca_tipos: tipos, busca_extras: extras,
    busca_precio_min: num("busca_precio_min"), busca_precio_max: num("busca_precio_max"),
    busca_habitaciones: num("busca_habitaciones"), busca_m2: num("busca_m2"), busca_notas: txt(f, "busca_notas", 2000),
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) {
    console.error("[crm] guardar búsqueda", error.code, error.message);
    return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0008_compradores_cruce.sql?" };
  }
  refreshContacto(id);
  return { ok: "Guardado ✓ — mira abajo los pisos que le encajan" };
}

export async function relacionPiso(contactoId: string, pisoId: string, relacion: string, nota?: string): Promise<Res> {
  const ses = await requireSession();
  const contacto_id = uuid(contactoId), piso_id = uuid(pisoId);
  if (!contacto_id || !piso_id || !(relacion in RELACIONES)) return { error: "Datos no válidos." };
  const db = supabaseAdmin();
  const { error } = await db.from("contacto_pisos").upsert(
    { contacto_id, piso_id, relacion, nota: nota || null, updated_at: new Date().toISOString() }, { onConflict: "contacto_id,piso_id" },
  );
  if (error) return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0008?" };
  const { data: p } = await db.from("pisos").select("titulo").eq("id", piso_id).single();
  const texto: Record<Relacion, string> = {
    propietario: "Es el propietario de", interesado: "Interesado en", enviado: "Piso enviado", visitado: "Ha visitado",
    oferta: "Ha hecho una oferta por", descartado: "Descarta",
  };
  await logActividad(db, ses, {
    contacto_id, piso_id, tipo: relacion === "enviado" ? "whatsapp" : "sistema", texto: `${texto[relacion as Relacion]}: ${p?.titulo ?? "piso"}`,
  });
  revalidatePath(`/panel/pisos/${piso_id}`);
  revalidatePath("/panel/hoy");
  refreshContacto(contacto_id);
  return { ok: `${RELACIONES[relacion as Relacion]} ✓` };
}

export async function relacionPisoForm(f: FormData) {
  await relacionPiso(String(f.get("contacto_id") ?? ""), String(f.get("piso_id") ?? ""), String(f.get("relacion") ?? ""));
}

export async function quitarRelacion(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  const { data } = await supabaseAdmin().from("contacto_pisos").delete().eq("id", id).select("contacto_id,piso_id").single();
  if (data) { refreshContacto(data.contacto_id); revalidatePath(`/panel/pisos/${data.piso_id}`); }
}
