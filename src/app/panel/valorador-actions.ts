"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { requireSession, supabaseAdmin } from "@/lib/admin";

/** Guarda los €/m² de referencia del valorador (un campo por municipio: p_<municipio>). */
export async function guardarPrecios(f: FormData) {
  const ses = await requireSession();
  const filas: { municipio: string; eur_m2: number; fuente: string; updated_at: string }[] = [];
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("p_")) continue;
    const municipio = k.slice(2).slice(0, 80);
    const n = Number(String(v).replace(/[.\s€]/g, ""));
    if (municipio && Number.isInteger(n) && n >= 300 && n <= 30000)
      filas.push({ municipio, eur_m2: n, fuente: `editado por ${ses.nombre}`, updated_at: new Date().toISOString() });
  }
  const nuevo = String(f.get("nuevo_municipio") ?? "").trim().slice(0, 80);
  const nuevoPrecio = Number(String(f.get("nuevo_precio") ?? "").replace(/[.\s€]/g, ""));
  if (nuevo && Number.isInteger(nuevoPrecio) && nuevoPrecio >= 300 && nuevoPrecio <= 30000)
    filas.push({ municipio: nuevo, eur_m2: nuevoPrecio, fuente: `añadido por ${ses.nombre}`, updated_at: new Date().toISOString() });
  let ok = "1";
  if (filas.length) {
    const { error } = await supabaseAdmin().from("precios_zona").upsert(filas, { onConflict: "municipio" });
    if (error) ok = "0";
  }
  updateTag("precios");
  revalidatePath("/panel/valorador");
  redirect(`/panel/valorador?ok=${ok}`);
}
