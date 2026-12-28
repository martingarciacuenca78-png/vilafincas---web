"use server";

import { revalidatePath } from "next/cache";
import { UUID } from "@/lib/busquedas";
import { supabaseAdmin } from "@/lib/db";
import { agencyEmails, esc, sendEmail, siteUrl } from "@/lib/email";
import { anotar, cuando } from "@/lib/reservas";

const COLS = "id,titulo,inicio_at,contacto_id,piso_id,contactos(nombre,telefono)";
type Fila = { id: string; titulo: string; inicio_at: string; contacto_id: string | null; piso_id: string | null; contactos: { nombre: string; telefono: string | null } | null };

async function avisar(asunto: string, c: Fila, extra = "") {
  await sendEmail({
    to: agencyEmails(), subject: asunto,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px"><p><b>${esc(c.titulo)}</b><br>${esc(cuando(c.inicio_at))}</p>${extra ? `<p>${esc(extra)}</p>` : ""}<p>${esc(c.contactos?.nombre ?? "")} · ${esc(c.contactos?.telefono ?? "")}</p>${c.contacto_id ? `<p><a href="${siteUrl()}/panel/contactos/${c.contacto_id}">Abrir la ficha</a></p>` : ""}</div>`,
  }).catch(() => false);
}

/** Cambia la cita solo si cumple la condición (futura o pasada) y la devuelve; null si ya no se podía. */
async function cambiar(t: string, cambio: Record<string, unknown>, futura: boolean): Promise<Fila | null> {
  if (!UUID.test(t)) return null;
  const ya = new Date().toISOString();
  let q = supabaseAdmin().from("citas").update(cambio).eq("token", t);
  q = futura ? q.eq("estado", "pendiente").gt("inicio_at", ya) : q.in("estado", ["pendiente", "hecha"]).eq("tipo", "visita").lt("fin_at", ya).is("opinion", null);
  const { data, error } = await q.select(COLS);
  if (error) console.error("[cita]", error.code, error.message);
  return (data?.[0] as unknown as Fila) ?? null;
}

export async function confirmar(f: FormData) {
  const t = String(f.get("t") ?? "");
  const c = await cambiar(t, { confirmada_at: new Date().toISOString() }, true);
  if (c) await anotar(supabaseAdmin(), "confirmada", `${c.contactos?.nombre ?? "El cliente"} ha confirmado: ${c.titulo}`, c);
  revalidatePath(`/cita/${t}`);
}

export async function anular(f: FormData) {
  const t = String(f.get("t") ?? "");
  const c = await cambiar(t, { estado: "cancelada" }, true);
  if (c) {
    const db = supabaseAdmin();
    await Promise.all([
      anotar(db, "anulada", `${c.contactos?.nombre ?? "El cliente"} ha anulado: ${c.titulo}`, c),
      c.contacto_id ? db.from("tareas").insert({ contacto_id: c.contacto_id, piso_id: c.piso_id, titulo: `${c.contactos?.nombre ?? "Cliente"} ha anulado la cita: proponer otra`, vence_at: new Date(Date.now() + 4 * 3_600_000).toISOString(), creado_por: "Piloto" }) : null,
      avisar(`Cita anulada: ${c.titulo}`, c),
    ]);
  }
  revalidatePath(`/cita/${t}`);
}

export async function opinar(f: FormData) {
  const t = String(f.get("t") ?? ""), v = String(f.get("v") ?? ""), texto = String(f.get("texto") ?? "").trim().slice(0, 1000) || null;
  if (!["encanta", "dudas", "no"].includes(v)) return;
  const c = await cambiar(t, { opinion: v, opinion_texto: texto, estado: "hecha" }, false);
  if (c) {
    const db = supabaseAdmin(), quien = c.contactos?.nombre ?? "El cliente", piso = c.titulo.replace(/^Visita: /, "");
    const frase = v === "encanta" ? `A ${quien} le encanta «${piso}»` : v === "dudas" ? `${quien} se está pensando «${piso}»` : `${quien} descarta «${piso}»`;
    const todo: PromiseLike<unknown>[] = [anotar(db, `opinion_${v}`, `${frase}${texto ? `: «${texto}»` : ""}`, c)];
    if (c.contacto_id) {
      todo.push(db.from("actividades").insert({ contacto_id: c.contacto_id, piso_id: c.piso_id, tipo: "visita", autor: "Cliente", resultado: v === "encanta" ? "Le interesa" : v === "no" ? "No le interesa" : null, texto: `Opinión tras la visita: ${frase}.${texto ? ` «${texto}»` : ""}` }));
      if (c.piso_id) todo.push(db.from("contacto_pisos").upsert({ contacto_id: c.contacto_id, piso_id: c.piso_id, relacion: v === "no" ? "descartado" : "visitado", updated_at: new Date().toISOString() }, { onConflict: "contacto_id,piso_id" }));
      if (v !== "no") todo.push(db.from("tareas").insert({ contacto_id: c.contacto_id, piso_id: c.piso_id, titulo: v === "encanta" ? `${frase}: llamar para hablar de la oferta` : `${frase}: resolver dudas`, detalle: texto, vence_at: new Date(Date.now() + (v === "encanta" ? 2 : 24) * 3_600_000).toISOString(), prioridad: v === "encanta" ? "alta" : "normal", creado_por: "Piloto" }));
    }
    if (v === "encanta") todo.push(avisar(`${frase}: llámale`, c, texto ?? ""));
    await Promise.all(todo);
  }
  revalidatePath(`/cita/${t}`);
}
