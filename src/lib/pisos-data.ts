import { cacheLife, cacheTag } from "next/cache";
import { supabaseAdmin, supabaseReady } from "./db";
import { EJEMPLOS, PISO_COLS, PISO_COLS_BASE, type Piso } from "./pisos";

/** Pisos visibles en la web (publicados y reservados). Si aún no hay ninguno, devuelve los de ejemplo. */
export async function getPisosWeb(): Promise<{ pisos: Piso[]; ejemplos: boolean }> {
  "use cache";
  cacheLife("hours");
  cacheTag("pisos");
  if (supabaseReady()) {
    const leer = (cols: string) => supabaseAdmin()
      .from("pisos").select(cols).in("estado", ["publicado", "reservado"])
      .order("destacado", { ascending: false }).order("created_at", { ascending: false }).limit(300);
    let { data, error } = await leer(PISO_COLS);
    // 42703 = falta la columna tour_url (SQL 0005 sin ejecutar): seguimos mostrando los pisos sin tour.
    if (error?.code === "42703") ({ data, error } = await leer(PISO_COLS_BASE));
    if (error) console.error("[pisos] error al leer", error.code, error.message);
    if (data && data.length) return { pisos: data as unknown as Piso[], ejemplos: false };
  }
  return { pisos: EJEMPLOS, ejemplos: true };
}

export async function getPisoWeb(slug: string): Promise<Piso | null> {
  const { pisos } = await getPisosWeb();
  return pisos.find((p) => p.slug === slug) ?? null;
}
