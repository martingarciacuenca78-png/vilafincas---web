"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { isLoggedIn, supabaseAdmin } from "@/lib/admin";
import { ESTADOS_PISO, EXTRAS, TIPOS_PISO, slugify } from "@/lib/pisos";
import { limpiarTourUrl } from "@/lib/tour";

const BUCKET = "pisos";

async function guard() {
  if (!(await isLoggedIn())) redirect("/panel/entrar");
}

function refresh(id?: string) {
  updateTag("pisos");
  revalidatePath("/panel/pisos");
  if (id) revalidatePath(`/panel/pisos/${id}`);
}

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const int = (f: FormData, k: string) => {
  const n = parseInt(String(f.get(k) ?? "").replace(/[.\s€]/g, ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export type SaveResult = { ok?: string; error?: string } | null;

export async function savePiso(_prev: SaveResult, f: FormData): Promise<SaveResult> {
  await guard();
  const id = txt(f, "id", 60);
  const titulo = txt(f, "titulo", 140);
  const municipio = txt(f, "municipio", 80);
  const tipo = txt(f, "tipo", 40) ?? "Piso";
  const estado = txt(f, "estado", 20) ?? "borrador";
  if (!titulo) return { error: "Escribe un título." };
  if (!municipio) return { error: "Escribe el municipio." };
  if (!(TIPOS_PISO as readonly string[]).includes(tipo)) return { error: "Tipo no válido." };
  if (!(ESTADOS_PISO as readonly string[]).includes(estado)) return { error: "Estado no válido." };
  const row: Record<string, unknown> = {
    titulo, municipio, tipo, estado, ref: txt(f, "ref", 40), barrio: txt(f, "barrio", 80), planta: txt(f, "planta", 40),
    cert_energetico: txt(f, "cert_energetico", 40), descripcion: txt(f, "descripcion", 8000),
    precio: int(f, "precio"), m2: int(f, "m2"), habitaciones: int(f, "habitaciones"), banos: int(f, "banos"),
    destacado: f.get("destacado") === "on", updated_at: new Date().toISOString(),
  };
  for (const [k] of EXTRAS) row[k] = f.get(k) === "on";
  const tourRaw = String(f.get("tour_url") ?? "").trim();
  const tour = limpiarTourUrl(tourRaw.slice(0, 2000));
  if (tourRaw && !tour) return { error: "El enlace del tour 3D no es válido: tiene que empezar por https://" };
  row.tour_url = tour;
  const db = supabaseAdmin();
  // 42703 = aún no existe la columna tour_url (falta el SQL 0005): guardamos el resto igualmente.
  let avisoTour = "";
  const sinTour = () => { delete row.tour_url; if (tour) avisoTour = " (el tour 3D no se ha guardado: ejecuta el SQL 0005_tour_3d.sql en Supabase)"; };
  if (id) {
    let { error } = await db.from("pisos").update(row).eq("id", id);
    if (error?.code === "42703") { sinTour(); ({ error } = await db.from("pisos").update(row).eq("id", id)); }
    if (error) { console.error("[pisos] update", error.code, error.message); return { error: `No se ha podido guardar (${error.code}).` }; }
    refresh(id);
    return avisoTour ? { error: `Guardado${avisoTour}` } : { ok: "Guardado ✓" };
  }
  row.slug = `${slugify(`${titulo} ${municipio}`)}-${Math.random().toString(36).slice(2, 6)}`;
  let { data, error } = await db.from("pisos").insert(row).select("id").single();
  if (error?.code === "42703") { sinTour(); ({ data, error } = await db.from("pisos").insert(row).select("id").single()); }
  if (error || !data) { console.error("[pisos] insert", error?.code, error?.message); return { error: `No se ha podido crear (${error?.code ?? "?"}). ¿Has ejecutado el SQL de pisos en Supabase?` }; }
  refresh();
  redirect(`/panel/pisos/${data.id}?nuevo=1`);
}

export async function deletePiso(f: FormData) {
  await guard();
  const id = String(f.get("id") ?? "");
  const db = supabaseAdmin();
  const { data } = await db.from("pisos").select("fotos").eq("id", id).single();
  const paths = ((data?.fotos ?? []) as string[]).map(storagePath).filter(Boolean) as string[];
  if (paths.length) await db.storage.from(BUCKET).remove(paths);
  await db.from("pisos").delete().eq("id", id);
  refresh();
  redirect("/panel/pisos");
}

function storagePath(url: string): string | null {
  const m = url.match(/\/storage\/v1\/object\/public\/pisos\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

async function getFotos(id: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin().from("pisos").select("fotos").eq("id", id).single();
  if (error) throw new Error(error.message);
  return (data?.fotos ?? []) as string[];
}

async function setFotos(id: string, fotos: string[]) {
  const { error } = await supabaseAdmin().from("pisos").update({ fotos, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh(id);
}

/** Sube una foto (ya reducida en el navegador) y la añade al final de la galería. */
export async function uploadFoto(f: FormData): Promise<{ url?: string; error?: string }> {
  await guard();
  const id = String(f.get("id") ?? "");
  const file = f.get("file");
  if (!id || !(file instanceof File)) return { error: "Falta la foto." };
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { error: "Formato no válido (usa JPG, PNG o WebP)." };
  if (file.size > 8 * 1024 * 1024) return { error: "La foto pesa demasiado." };
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const db = supabaseAdmin();
  const { error } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) { console.error("[pisos] upload", error.message); return { error: `No se ha podido subir (${error.message}).` }; }
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  try {
    await setFotos(id, [...(await getFotos(id)), url]);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Error al guardar la foto." };
  }
  return { url };
}

/** Reordena o elimina fotos: recibe la lista final de URLs. */
export async function updateFotos(id: string, fotos: string[]): Promise<{ error?: string }> {
  await guard();
  try {
    const before = await getFotos(id);
    const keep = fotos.filter((u) => before.includes(u));
    const removed = before.filter((u) => !keep.includes(u)).map(storagePath).filter(Boolean) as string[];
    await setFotos(id, keep);
    if (removed.length) await supabaseAdmin().storage.from(BUCKET).remove(removed);
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se ha podido guardar." };
  }
}
