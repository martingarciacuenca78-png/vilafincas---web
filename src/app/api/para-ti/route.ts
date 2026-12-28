import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { UUID, leerBusqueda } from "@/lib/busquedas";
import { anotar } from "@/lib/reservas";

/** El comprador dice si un piso de su selección le gusta o no. Se apunta en su ficha y, si le gusta, avisa al equipo. */
export async function POST(request: Request) {
  const b = await request.json().catch(() => null) as { token?: string; piso?: string; reaccion?: string } | null;
  if (!b || !UUID.test(b.token ?? "") || !UUID.test(b.piso ?? "") || !["gusta", "no"].includes(b.reaccion ?? "") || !supabaseReady()) return Response.json({ error: "Petición no válida." }, { status: 400 });
  const db = supabaseAdmin();
  const x = await leerBusqueda(db, b.token!);
  const c = x?.lista.find((l) => l.piso.id === b.piso);
  if (!x || !c) return Response.json({ error: "Este piso ya no está disponible." }, { status: 404 });
  if (c.reaccion === b.reaccion) return Response.json({ ok: true });
  const gusta = b.reaccion === "gusta";
  const { error } = await db.from("busqueda_pisos").upsert({ busqueda_id: x.b.id, piso_id: c.piso.id, reaccion: b.reaccion, reaccion_at: new Date().toISOString() }, { onConflict: "busqueda_id,piso_id" });
  if (error) { console.error("[para-ti]", error.code, error.message); return Response.json({ error: "No se ha guardado." }, { status: 500 }); }
  // No rebajamos relaciones más avanzadas (visitado, oferta).
  const { data: rel } = await db.from("contacto_pisos").select("relacion").eq("contacto_id", x.b.contacto_id).eq("piso_id", c.piso.id).maybeSingle();
  if (!rel || ["enviado", "interesado", "descartado"].includes(rel.relacion))
    await db.from("contacto_pisos").upsert({ contacto_id: x.b.contacto_id, piso_id: c.piso.id, relacion: gusta ? "interesado" : "descartado", updated_at: new Date().toISOString() }, { onConflict: "contacto_id,piso_id" });
  if (gusta && c.reaccion !== "gusta") {
    await Promise.all([
      db.from("tareas").insert({ contacto_id: x.b.contacto_id, piso_id: c.piso.id, titulo: `A ${x.b.nombre} le gusta «${c.piso.titulo}»: proponer visita`, vence_at: new Date(Date.now() + 86_400_000).toISOString(), prioridad: "alta", creado_por: "Piloto" }),
      anotar(db, "gusta", `A ${x.b.nombre} le gusta «${c.piso.titulo}»`, { contacto_id: x.b.contacto_id, piso_id: c.piso.id }),
    ]);
  }
  return Response.json({ ok: true });
}
