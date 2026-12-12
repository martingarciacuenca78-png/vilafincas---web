import { getSession, supabaseAdmin } from "@/lib/admin";
import { csvCelda } from "@/lib/extras";
import { TIPOS_CONTACTO, etapaLabel, type TipoContacto } from "@/lib/crm";

/** Descarga todos los contactos en CSV (se abre en Excel). */
export async function GET() {
  if (!(await getSession())) return new Response("No autorizado", { status: 401 });
  const db = supabaseAdmin();
  const [{ data }, { data: us }] = await Promise.all([
    db.from("contactos").select("*").order("created_at").limit(20000),
    db.from("usuarios").select("id,nombre"),
  ]);
  const nombres = new Map((us ?? []).map((u) => [u.id, u.nombre]));
  const cols = ["nombre", "telefono", "email", "tipo", "etapa", "lleva", "etiquetas", "valor_estimado", "origen", "alta", "ultima_actividad", "busca_zonas", "busca_precio_max", "notas"];
  const filas = (data ?? []).map((c) => [
    c.nombre, c.telefono, c.email, TIPOS_CONTACTO[c.tipo as TipoContacto] ?? c.tipo, etapaLabel(c.tipo, c.etapa ?? "nuevo"),
    c.asignado_a ? nombres.get(c.asignado_a) : "", c.etiquetas, c.valor_estimado, c.origen, String(c.created_at).slice(0, 10),
    String(c.ultima_actividad_at ?? "").slice(0, 10), c.busca_municipios ?? "", c.busca_precio_max ?? "", c.notas,
  ].map(csvCelda).join(";"));
  const csv = "﻿" + [cols.join(";"), ...filas].join("\r\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="contactos-vilafincas-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
