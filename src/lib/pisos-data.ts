import { cacheLife, cacheTag } from "next/cache";
import { supabaseAdmin, supabaseReady } from "./db";
import { EJEMPLOS, PISO_COLS, type Piso } from "./pisos";

/** Pisos visibles en la web (publicados y reservados). Si aún no hay ninguno, devuelve los de ejemplo. */
export async function getPisosWeb(): Promise<{ pisos: Piso[]; ejemplos: boolean }> {
  "use cache";
  cacheLife("hours");
  cacheTag("pisos");
  if (supabaseReady()) {
    const { data, error } = await supabaseAdmin()
      .from("pisos").select(PISO_COLS).in("estado", ["publicado", "reservado"])
      .order("destacado", { ascending: false }).order("created_at", { ascending: false }).limit(300);
    if (error) console.error("[pisos] error al leer", error.code, error.message);
    if (data && data.length) return { pisos: data as Piso[], ejemplos: false };
  }
  return { pisos: EJEMPLOS, ejemplos: true };
}

export async function getPisoWeb(slug: string): Promise<Piso | null> {
  const { pisos } = await getPisosWeb();
  return pisos.find((p) => p.slug === slug) ?? null;
}
