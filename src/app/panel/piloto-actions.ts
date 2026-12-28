"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession, supabaseAdmin } from "@/lib/admin";

const H = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function guardarPiloto(f: FormData) {
  await requireSession();
  const n = (k: string, a: number, b: number, d: number) => { const v = Number(f.get(k)); return Number.isInteger(v) && v >= a && v <= b ? v : d; };
  const h = (k: string, d: string) => { const v = String(f.get(k) ?? ""); return H.test(v) ? v : d; };
  const cerrados = [...String(f.get("cerrados") ?? "").matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)]
    .map(([, d, m, y]) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`)
    .filter((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d)).slice(0, 100);
  const { error } = await supabaseAdmin().from("piloto_ajustes").upsert({
    id: true, reservas: f.get("reservas") === "on", enviar_pisos: f.get("enviar_pisos") === "on", recordar: f.get("recordar") === "on", opinion: f.get("opinion") === "on",
    dias: [1, 2, 3, 4, 5, 6, 7].filter((d) => f.get(`d${d}`) === "on"),
    manana_de: h("manana_de", "09:30"), manana_a: h("manana_a", "13:00"), tarde_de: h("tarde_de", "17:00"), tarde_a: h("tarde_a", "20:00"),
    duracion: n("duracion", 15, 180, 45), cada: n("cada", 15, 240, 60), antelacion_h: n("antelacion_h", 0, 168, 12), a_la_vez: n("a_la_vez", 1, 20, 1), cerrados, updated_at: new Date().toISOString(),
  });
  if (error) console.error("[piloto] guardar", error.code, error.message);
  revalidatePath("/panel/piloto");
  redirect(`/panel/piloto?ok=${error ? 0 : 1}#ajustes`);
}
