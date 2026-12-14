"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { logActividad } from "@/lib/crm";
import { MAX_TESTIGOS, SERVICIOS_KEYS, nuevoToken, type DossierDatos, type Servicio, type Testigo } from "@/lib/dossier";

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const txt = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const num = (f: FormData, k: string, max = 100_000_000) => {
  const n = parseInt(String(f.get(k) ?? "").replace(/[.\s€]/g, "").replace(",", "."), 10);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};
const urlFoto = (v: string | null) => (v && /^https:\/\/\S+$/i.test(v) ? v : null);

/** Guarda el dossier del contacto (lo crea la primera vez, con su enlace privado). */
export async function guardarDossier(f: FormData) {
  const ses = await requireSession();
  const contactoId = uuid(f.get("contacto_id"));
  if (!contactoId) return;
  const testigos: Testigo[] = [];
  for (let i = 0; i < MAX_TESTIGOS; i++) {
    const texto = txt(f, `t_texto_${i}`, 140);
    if (!texto) continue;
    const sit = String(f.get(`t_sit_${i}`) ?? "");
    testigos.push({ texto, m2: num(f, `t_m2_${i}`, 5000), precio: num(f, `t_precio_${i}`), situacion: sit === "vendido" || sit === "en venta" ? sit : "" });
  }
  const asc = String(f.get("ascensor") ?? "");
  const datos: DossierDatos = {
    direccion: txt(f, "direccion", 160),
    municipio: txt(f, "municipio", 80) ?? "Viladecans",
    tipo: txt(f, "tipo", 60) ?? "Piso",
    m2: num(f, "m2", 5000),
    habitaciones: num(f, "habitaciones", 30),
    banos: num(f, "banos", 20),
    planta: txt(f, "planta", 40),
    ascensor: asc === "si" ? true : asc === "no" ? false : null,
    estado: txt(f, "estado", 60),
    extras: String(f.get("extras") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12),
    foto: urlFoto(txt(f, "foto", 600)),
    precio_min: num(f, "precio_min"),
    precio_max: num(f, "precio_max"),
    precio_salida: num(f, "precio_salida"),
    eur_m2_zona: num(f, "eur_m2_zona", 50_000),
    testigos,
    servicios: f.getAll("servicios").map(String).filter((k): k is Servicio => (SERVICIOS_KEYS as string[]).includes(k)),
    honorarios: txt(f, "honorarios", 120),
    exclusiva_meses: num(f, "exclusiva_meses", 36) || null,
    agente_nombre: txt(f, "agente_nombre", 80),
    agente_tel: txt(f, "agente_tel", 30),
    nota: txt(f, "nota", 800),
    google: txt(f, "google", 80),
    experiencia: txt(f, "experiencia", 600),
  };
  const db = supabaseAdmin();
  const { data: ya } = await db.from("dossiers").select("id").eq("contacto_id", contactoId).maybeSingle();
  const { error } = ya
    ? await db.from("dossiers").update({ datos, updated_at: new Date().toISOString() }).eq("id", ya.id)
    : await db.from("dossiers").insert({ contacto_id: contactoId, piso_id: uuid(f.get("piso_id")), token: nuevoToken(), datos, creado_por: ses.nombre });
  const ruta = `/panel/contactos/${contactoId}/dossier`;
  if (error) {
    console.error("[dossier] guardar", error.code, error.message);
    redirect(`${ruta}?error=1`);
  }
  if (!ya) await logActividad(db, ses, { contacto_id: contactoId, tipo: "valoracion", texto: "Dossier de captación preparado." });
  revalidatePath(ruta);
  revalidatePath(`/panel/contactos/${contactoId}`);
  redirect(`${ruta}?ok=1`);
}
