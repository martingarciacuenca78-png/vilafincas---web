import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/admin";
import { esLunesMadrid, informeSemanal } from "@/lib/informe";
import { recordatoriosTareas } from "@/lib/recordatorios";
import { SEG_COLUMNS, enviarPaso, pasoPendiente, resumenAgencia, seguimientoActivo, type LeadSeg } from "@/lib/seguimiento";

/**
 * Lo llama Vercel Cron una vez al día (vercel.json), con la cabecera Authorization: Bearer CRON_SECRET.
 * 1) Envía a cada propietario el email de seguimiento que le toque (día 2 o día 7).
 * 2) Manda a la agencia el resumen de contactos calientes y sin llamar.
 * 3) Los lunes, además, el informe semanal de marketing.
 * 4) Recordatorio de tareas del CRM vencidas y de hoy.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const desde = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db.from("leads").select(SEG_COLUMNS).gte("created_at", desde).limit(1000);
  if (error) {
    console.error("[seguimiento] error al leer leads", error.code, error.message);
    return Response.json({ error: "No se pudieron leer los contactos" }, { status: 500 });
  }
  const leads = (data ?? []) as LeadSeg[];

  const enviados: Record<string, number> = { bienvenida: 0, dia2: 0, dia7: 0 };
  if (seguimientoActivo()) {
    for (const l of leads) {
      const paso = pasoPendiente(l);
      if (paso && (await enviarPaso(db, l, paso))) enviados[paso]++;
    }
  }
  const enResumen = await resumenAgencia(leads);
  let informe = false;
  if (esLunesMadrid()) {
    try {
      informe = await informeSemanal(db, leads);
    } catch (e) {
      console.error("[seguimiento] informe semanal falló", e);
    }
  }
  let tareas = 0;
  try {
    tareas = await recordatoriosTareas(db);
  } catch (e) {
    console.error("[seguimiento] recordatorio de tareas falló", e);
  }
  return Response.json({ ok: true, seguimientoActivo: seguimientoActivo(), enviados, enResumen, informe, tareas });
}
