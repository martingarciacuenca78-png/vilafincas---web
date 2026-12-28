import { scoreLead, validateLead, type Lead } from "@/lib/lead";
import { notifyNewLead } from "@/lib/notify";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { SEG_COLUMNS, enviarPaso, seguimientoActivo, type LeadSeg } from "@/lib/seguimiento";
import { codigoValido, recomendadorPorCodigo, registrarReferido } from "@/lib/referidos";
import { PRECIOS_DEFECTO, origenValorador, validateVivienda, valorar, type Valoracion, type Vivienda } from "@/lib/valorador";

/** Valorador online: guarda al propietario como lead (con tarea en el CRM) y le devuelve un precio orientativo. */
export async function POST(request: Request) {
  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const lead: Lead = {
    tipo: String(b.tipo ?? ""), municipio: String(b.municipio ?? ""), cp: String(b.cp ?? "").trim(),
    plazo: String(b.plazo ?? ""), anunciada: String(b.anunciada ?? ""), nombre: String(b.nombre ?? "").trim(),
    telefono: String(b.telefono ?? "").replace(/\s/g, ""), email: String(b.email ?? "").trim(),
    consentimiento: b.consentimiento === true,
  };
  const viv: Vivienda = {
    tipo: lead.tipo, m2: Number(b.m2), habitaciones: Number(b.habitaciones), banos: Number(b.banos),
    planta: String(b.planta ?? ""), ascensor: b.ascensor === true, estado_vivienda: String(b.estado_vivienda ?? ""),
    extras: Array.isArray(b.extras) ? b.extras.map(String) : [],
  };
  const error = validateLead(lead) ?? validateVivienda(viv);
  if (error) return Response.json({ error }, { status: 400 });
  if (!supabaseReady()) return Response.json({ error: "El valorador aún no está conectado." }, { status: 503 });

  const direccion = String(b.direccion ?? "").trim().slice(0, 200) || null; // desde el mapa 3D
  const db = supabaseAdmin();
  // Llega por el enlace de alguien que nos recomienda (/r/<codigo>).
  const refCodigo = codigoValido(b.ref);
  const rec = refCodigo ? await recomendadorPorCodigo(db, refCodigo) : null;
  const yaEstaba = rec ? await fichaExiste(db, lead.telefono, lead.email) : false;
  let eurM2: number | undefined = PRECIOS_DEFECTO[lead.municipio];
  const { data: precio } = await db.from("precios_zona").select("eur_m2").eq("municipio", lead.municipio).maybeSingle();
  if (precio?.eur_m2) eurM2 = precio.eur_m2;
  const val: Valoracion | null = eurM2 ? valorar(viv, eurM2) : null;

  // Quien hace la valoración online ya ha mostrado interés: un poco más de prioridad.
  const puntuacion = Math.min(100, scoreLead(lead) + 5);
  const fila = {
    ...lead, puntuacion, origen: origenValorador(rec ? `referido-${rec.codigo}` : b.o),
    user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    m2: viv.m2, habitaciones: viv.habitaciones, banos: viv.banos, planta: viv.planta,
    ascensor: viv.planta === "Casa (sin planta)" ? null : viv.ascensor, estado_vivienda: viv.estado_vivienda, extras: viv.extras,
    valor_min: val?.min ?? null, valor_max: val?.max ?? null, valor_medio: val?.medio ?? null,
    ...(direccion ? { direccion } : {}),
  };
  let { data: saved, error: dbError } = await db.from("leads").insert(fila).select("id,contacto_id").single();
  if (dbError?.code === "PGRST204" && direccion) {
    // Falta el SQL 0015: la dirección va en las notas para no perderla.
    const sin: Partial<typeof fila> = { ...fila };
    delete sin.direccion;
    ({ data: saved, error: dbError } = await db.from("leads").insert({ ...sin, notas: `Dirección: ${direccion}` }).select("id,contacto_id").single());
  }
  if (dbError?.code === "PGRST204") {
    // Falta el SQL 0010: guardamos al menos el contacto con los datos en las notas.
    console.warn("[valorar] falta la migración 0010; guardo sin columnas nuevas");
    const notas = `${direccion ? `Dirección: ${direccion}. ` : ""}Valorador: ${viv.m2} m², ${viv.habitaciones} hab., ${viv.banos} baños, planta ${viv.planta}${viv.ascensor ? " con ascensor" : ""}, ${viv.estado_vivienda}${viv.extras.length ? ", " + viv.extras.join(", ") : ""}.${val ? ` Estimado ${val.min}–${val.max} €.` : ""}`;
    ({ data: saved, error: dbError } = await db.from("leads").insert({ ...lead, puntuacion, origen: fila.origen, user_agent: fila.user_agent, notas }).select("id,contacto_id").single());
  }
  if (dbError) {
    console.error("[valorar] error al guardar", dbError.code, dbError.message);
    return Response.json({ error: "No hemos podido guardar tus datos. Inténtalo de nuevo.", codigo: dbError.code ?? null }, { status: 500 });
  }
  if (rec && saved?.contacto_id) {
    try {
      await registrarReferido(db, rec, saved.contacto_id, "valorador", yaEstaba);
    } catch (e) {
      console.error("[valorar] referido", e);
    }
  }
  try {
    const txtVal = val ? `${val.min.toLocaleString("es-ES")} – ${val.max.toLocaleString("es-ES")} € (${viv.m2} m²)` : `${viv.m2} m², sin precio de zona`;
    const donde = direccion ? `${txtVal} · ${direccion}` : txtVal;
    await notifyNewLead(lead, puntuacion, rec ? `${donde} · 🤝 recomendado por ${rec.nombre}` : donde);
  } catch (e) {
    console.error("[valorar] aviso por email falló", e);
  }
  if (saved && seguimientoActivo()) {
    try {
      const { data: l } = await db.from("leads").select(SEG_COLUMNS).eq("id", saved.id).single();
      if (l) await enviarPaso(db, l as LeadSeg, "bienvenida");
    } catch (e) {
      console.error("[valorar] email de bienvenida falló", e);
    }
  }
  return Response.json({ ok: true, valoracion: val });
}

/** ¿Había ya una ficha con este teléfono o email? (antes de que el formulario la cree) */
async function fichaExiste(db: ReturnType<typeof supabaseAdmin>, tel: string, email: string): Promise<boolean> {
  const t = tel.replace(/^\+?34/, "");
  const { data } = await db.from("contactos").select("id").or(`telefono.eq.${t},email.ilike.${email.replace(/[,()*%_\\]/g, "")}`).limit(1);
  return !!data?.length;
}
