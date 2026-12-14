"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { TIPOS_CONTACTO, logActividad, normTel, type TipoAct } from "@/lib/crm";
import { ESTADOS_OP, TIPOS_DOC, parseCSV } from "@/lib/extras";
import type { Res } from "./crm-actions";
import { avisarRecompensas } from "@/lib/referidos";

const txt = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const num = (f: FormData, k: string) => {
  const n = Number(String(f.get(k) ?? "").replace(/[.\s€%]/g, "").replace(",", "."));
  return Number.isFinite(n) && String(f.get(k) ?? "").trim() !== "" ? n : null;
};
const fecha = (f: FormData, k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(String(f.get(k) ?? "")) ? String(f.get(k)) : null);

/* ================= Plantillas ================= */

export async function guardarPlantilla(_prev: Res, f: FormData): Promise<Res> {
  await requireSession();
  const id = uuid(f.get("id"));
  const nombre = txt(f, "nombre", 80), texto = txt(f, "texto", 4000);
  if (!nombre || !texto) return { error: "Escribe nombre y texto." };
  const fila = { nombre, texto, canal: f.get("canal") === "email" ? "email" : "whatsapp", asunto: txt(f, "asunto", 200), orden: Number(f.get("orden") ?? 0) || 0 };
  const db = supabaseAdmin();
  const { error } = id ? await db.from("plantillas").update(fila).eq("id", id) : await db.from("plantillas").insert(fila);
  if (error) return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0009?" };
  revalidatePath("/panel/plantillas");
  return { ok: "Guardada ✓" };
}

export async function borrarPlantilla(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  if (id) await supabaseAdmin().from("plantillas").delete().eq("id", id);
  revalidatePath("/panel/plantillas");
}

/** Apunta en el historial que se ha enviado una plantilla. */
export async function registrarEnvio(contactoId: string, canal: "whatsapp" | "email", nombre: string, texto: string): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(contactoId);
  if (!id) return { error: "Datos no válidos." };
  await logActividad(supabaseAdmin(), ses, { contacto_id: id, tipo: canal as TipoAct, resultado: null, texto: `«${nombre}»: ${texto.slice(0, 1500)}` });
  revalidatePath(`/panel/contactos/${id}`);
  return { ok: "Apuntado ✓" };
}

/* ================= Documentos ================= */

export async function subirDocumento(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const contacto_id = uuid(f.get("contacto_id")), piso_id = uuid(f.get("piso_id"));
  const file = f.get("file");
  const tipo = String(f.get("tipo") ?? "otro");
  if (!contacto_id && !piso_id) return { error: "Datos no válidos." };
  if (!(file instanceof File) || file.size === 0) return { error: "Elige un archivo." };
  if (file.size > 4 * 1024 * 1024) return { error: "El archivo pesa más de 4 MB. Comprímelo o haz la foto con menos calidad." };
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  const path = `${contacto_id ?? `piso-${piso_id}`}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const db = supabaseAdmin();
  const { error: upErr } = await db.storage.from("documentos").upload(path, file, { contentType: file.type || "application/octet-stream" });
  if (upErr) {
    console.error("[crm] subir documento", upErr.message);
    return { error: `No se ha podido subir (${upErr.message}). ¿Has ejecutado el SQL 0009?` };
  }
  const nombre = (txt(f, "nombre", 120) ?? file.name.slice(0, 120)).trim();
  const { error } = await db.from("documentos").insert({
    contacto_id, piso_id, nombre, tipo: tipo in TIPOS_DOC ? tipo : "otro", path, tamano: file.size, subido_por: ses.nombre,
  });
  if (error) return { error: "No se ha podido guardar el documento." };
  if (contacto_id) await logActividad(db, ses, { contacto_id, tipo: "sistema", texto: `Documento subido: ${nombre}` });
  if (contacto_id) revalidatePath(`/panel/contactos/${contacto_id}`);
  if (piso_id) revalidatePath(`/panel/pisos/${piso_id}`);
  return { ok: "Subido ✓" };
}

export async function borrarDocumento(f: FormData) {
  await requireSession();
  const id = uuid(f.get("id"));
  if (!id) return;
  const db = supabaseAdmin();
  const { data } = await db.from("documentos").delete().eq("id", id).select("path,contacto_id,piso_id").single();
  if (!data) return;
  await db.storage.from("documentos").remove([data.path]);
  if (data.contacto_id) revalidatePath(`/panel/contactos/${data.contacto_id}`);
  if (data.piso_id) revalidatePath(`/panel/pisos/${data.piso_id}`);
}

/* ================= Operaciones ================= */

export async function guardarOperacion(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  const estado = String(f.get("estado") ?? "reservada");
  const db = supabaseAdmin();
  const piso_id = uuid(f.get("piso_id"));
  let titulo = txt(f, "titulo", 200);
  if (!titulo && piso_id) titulo = (await db.from("pisos").select("titulo").eq("id", piso_id).single()).data?.titulo ?? null;
  if (!titulo) return { error: "Elige el piso o escribe un título." };
  const fila = {
    titulo, piso_id, estado: estado in ESTADOS_OP ? estado : "reservada",
    vendedor_id: uuid(f.get("vendedor_id")), comprador_id: uuid(f.get("comprador_id")), agente_id: uuid(f.get("agente_id")),
    precio: num(f, "precio"), comision_pct: num(f, "comision_pct"), comision_fija: num(f, "comision_fija"), reparto_agente_pct: num(f, "reparto_agente_pct"),
    fecha_arras: fecha(f, "fecha_arras"), fecha_escritura: fecha(f, "fecha_escritura"), fecha_cobro: fecha(f, "fecha_cobro"),
    notas: txt(f, "notas", 3000), updated_at: new Date().toISOString(),
  };
  const { data: antes } = id ? await db.from("operaciones").select("estado").eq("id", id).single() : { data: null };
  const { data, error } = id
    ? await db.from("operaciones").update(fila).eq("id", id).select("id").single()
    : await db.from("operaciones").insert(fila).select("id").single();
  if (error) {
    console.error("[crm] operación", error.code, error.message);
    return { error: "No se ha podido guardar. ¿Has ejecutado el SQL 0009?" };
  }
  // Historial de vendedor y comprador; y el piso pasa a reservado / vendido.
  if (!antes || antes.estado !== fila.estado) {
    const t = `Operación ${ESTADOS_OP[fila.estado as keyof typeof ESTADOS_OP].toLowerCase()}: ${titulo}`;
    for (const c of [fila.vendedor_id, fila.comprador_id]) if (c) await logActividad(db, ses, { contacto_id: c, piso_id, tipo: "sistema", texto: t });
    if (piso_id) {
      const estadoPiso = fila.estado === "caida" ? "publicado" : ["escriturada", "cobrada"].includes(fila.estado) ? "vendido" : "reservado";
      await db.from("pisos").update({ estado: estadoPiso, updated_at: new Date().toISOString() }).eq("id", piso_id);
      revalidatePath("/panel/pisos");
    }
    // Programa de referidos: recompensa a quien les recomendó y recordatorio para invitarles a recomendar.
    if (["escriturada", "cobrada"].includes(fila.estado)) {
      const clientes = [fila.vendedor_id, fila.comprador_id].filter((c): c is string => !!c);
      try {
        await avisarRecompensas(db, clientes, titulo, ses.nombre);
        const { data: yaInv } = await db.from("recomendadores").select("contacto_id").in("contacto_id", clientes).not("invitado_at", "is", null);
        const invitados = new Set((yaInv ?? []).map((x) => x.contacto_id));
        const { data: abiertas } = await db.from("tareas").select("contacto_id").in("contacto_id", clientes).like("titulo", "🎁 Invitar a %");
        const conTarea = new Set((abiertas ?? []).map((x) => x.contacto_id));
        const { data: noms } = await db.from("contactos").select("id,nombre").in("id", clientes);
        for (const c of noms ?? []) {
          if (invitados.has(c.id) || conTarea.has(c.id)) continue;
          await db.from("tareas").insert({
            contacto_id: c.id, titulo: `🎁 Invitar a ${c.nombre} a recomendarnos`,
            detalle: "Acaba de cerrar su operación. Desde su ficha, «Programa de referidos» → «Invitar a recomendarnos» (WhatsApp ya escrito).",
            vence_at: new Date(Date.now() + 2 * 86_400_000).toISOString(), prioridad: "normal", creado_por: "Automático",
          });
        }
        revalidatePath("/panel/referidos");
      } catch (e) {
        console.error("[crm] referidos al cerrar operación", e);
      }
    }
    if (fila.comprador_id && ["arras", "escriturada", "cobrada"].includes(fila.estado)) {
      await db.from("contactos").update({ etapa: fila.estado === "arras" ? "arras" : "cerrado", etapa_at: new Date().toISOString() }).eq("id", fila.comprador_id).neq("tipo", "propietario");
    }
  }
  revalidatePath("/panel/operaciones");
  if (!id) redirect(`/panel/operaciones?ok=${data.id}`);
  return { ok: "Guardada ✓" };
}

export async function borrarOperacion(f: FormData) {
  const ses = await requireSession();
  const id = uuid(f.get("id"));
  if (!id || ses.rol !== "admin") return;
  await supabaseAdmin().from("operaciones").delete().eq("id", id);
  revalidatePath("/panel/operaciones");
}

/* ================= Importar contactos ================= */

export async function importarContactos(_prev: Res, f: FormData): Promise<Res> {
  const ses = await requireSession();
  let texto = String(f.get("csv") ?? "");
  const file = f.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 3 * 1024 * 1024) return { error: "El archivo es demasiado grande (máx. 3 MB)." };
    texto = await file.text();
  }
  const filas = parseCSV(texto);
  if (filas.length < 2) return { error: "No hay filas. La primera fila debe tener los títulos: nombre, telefono, email…" };
  const cab = filas[0].map((h) => h.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim());
  const col = (...nombres: string[]) => cab.findIndex((h) => nombres.some((n) => h === n || h.startsWith(n)));
  const iNombre = col("nombre", "name", "cliente"), iTel = col("telefono", "tel", "movil", "phone"), iEmail = col("email", "correo", "e-mail");
  const iTipo = col("tipo"), iEtiq = col("etiquetas", "tags"), iNotas = col("notas", "observaciones", "comentarios");
  if (iNombre < 0 || (iTel < 0 && iEmail < 0)) return { error: "Faltan columnas: hace falta «nombre» y «telefono» o «email»." };
  const tipoDefecto = String(f.get("tipo") ?? "comprador");

  const db = supabaseAdmin();
  const { data: existentes } = await db.from("contactos").select("telefono,email").limit(20000);
  const tels = new Set((existentes ?? []).map((e) => e.telefono).filter(Boolean));
  const emails = new Set((existentes ?? []).map((e) => (e.email ?? "").toLowerCase()).filter(Boolean));
  const nuevos: Record<string, unknown>[] = [];
  let duplicados = 0, malos = 0;
  for (const r of filas.slice(1, 5001)) {
    const nombre = (r[iNombre] ?? "").trim().slice(0, 120);
    const telefono = iTel >= 0 ? normTel(r[iTel] ?? "") : null;
    const email = iEmail >= 0 ? (r[iEmail] ?? "").trim().toLowerCase().slice(0, 200) || null : null;
    if (!nombre || (!telefono && !email)) { malos++; continue; }
    if ((telefono && tels.has(telefono)) || (email && emails.has(email))) { duplicados++; continue; }
    if (telefono) tels.add(telefono);
    if (email) emails.add(email);
    const tipoFila = iTipo >= 0 ? (r[iTipo] ?? "").trim().toLowerCase() : "";
    nuevos.push({
      nombre, telefono, email, tipo: tipoFila in TIPOS_CONTACTO ? tipoFila : tipoDefecto in TIPOS_CONTACTO ? tipoDefecto : "otro",
      etiquetas: iEtiq >= 0 ? (r[iEtiq] ?? "").split(/[,;|]/).map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 10) : [],
      notas: iNotas >= 0 ? (r[iNotas] ?? "").trim().slice(0, 5000) || null : null,
      origen: "importado", asignado_a: ses.usuarioId,
    });
  }
  for (let i = 0; i < nuevos.length; i += 500) {
    const { error } = await db.from("contactos").insert(nuevos.slice(i, i + 500));
    if (error) return { error: `Se han importado ${i} y ha fallado el resto (${error.code}).` };
  }
  revalidatePath("/panel/contactos");
  return { ok: `Importados ${nuevos.length} contactos ✓${duplicados ? ` · ${duplicados} ya existían` : ""}${malos ? ` · ${malos} filas sin nombre o sin teléfono/email` : ""}` };
}
