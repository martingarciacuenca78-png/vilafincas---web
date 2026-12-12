import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { CONTACTO_COLS, avisoSQL, etapasDe, euros, hace, listUsuarios, type Contacto, type Embudo } from "@/lib/crm";
import PanelNav from "../PanelNav";
import { Kanban, type Tarjeta } from "../crm-ui";

export const metadata: Metadata = { title: "Embudo · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

const CERRADAS = ["descartado", "perdido", "cerrado"];

export default async function EmbudoPage({ searchParams }: PageProps<"/panel/embudo">) {
  const ses = await requireSession();
  const sp = await searchParams;
  const embudo: Embudo = sp.e === "venta" ? "venta" : "captacion";
  const mios = sp.mios === "1" && !!ses.usuarioId;
  const db = supabaseAdmin();
  let q = db.from("contactos").select(CONTACTO_COLS).order("etapa_at", { ascending: false }).limit(800);
  q = embudo === "captacion" ? q.eq("tipo", "propietario") : q.in("tipo", ["comprador", "inversor", "inquilino"]);
  if (mios) q = q.eq("asignado_a", ses.usuarioId!);
  const [{ data, error }, usuarios] = await Promise.all([q, listUsuarios(db, false)]);
  const rows = (data ?? []) as Contacto[];
  const nombres = Object.fromEntries(usuarios.map((u) => [u.id, u.nombre]));
  const etapas = etapasDe(embudo);

  const tarjetas: Tarjeta[] = rows.map((c) => ({
    id: c.id, nombre: c.nombre, etapa: c.etapa, valor: euros(c.valor_estimado), tags: c.etiquetas.slice(0, 3),
    meta: [`en esta etapa ${hace(c.etapa_at).replace("hace ", "")}`, c.asignado_a && nombres[c.asignado_a] ? `👤 ${nombres[c.asignado_a]}` : null].filter(Boolean).join(" · "),
  }));
  const activos = rows.filter((c) => !CERRADAS.includes(c.etapa));
  const valor = activos.reduce((s, c) => s + (c.valor_estimado ?? 0), 0);
  const ganados = rows.filter((c) => c.etapa === (embudo === "captacion" ? "exclusiva" : "cerrado")).length;
  const perdidos = rows.filter((c) => c.etapa === (embudo === "captacion" ? "descartado" : "perdido")).length;
  const link = (cambios: Record<string, string | null>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ e: embudo, mios: mios ? "1" : null, ...cambios })) if (v) p.set(k, v);
    return `/panel/embudo?${p}`;
  };

  return (
    <main className="panel panel-wide">
      <PanelNav active="/panel/embudo" />
      <h1>Embudo</h1>
      <nav className="panel-tabs" aria-label="Embudo">
        <Link href={link({ e: "captacion" })} className={embudo === "captacion" ? "on" : ""}>Captación (propietarios)</Link>
        <Link href={link({ e: "venta" })} className={embudo === "venta" ? "on" : ""}>Venta (compradores)</Link>
        {ses.usuarioId && <Link href={link({ mios: mios ? null : "1" })} className={mios ? "on" : ""}>👤 Solo los míos</Link>}
      </nav>
      {error && <p className="panel-error">{avisoSQL(error.code)}</p>}
      <div className="crm-kpis">
        <div><b>{activos.length}</b><span>en curso</span></div>
        <div><b>{valor ? euros(valor) : "—"}</b><span>valor estimado en curso</span></div>
        <div className="good"><b>{ganados}</b><span>{embudo === "captacion" ? "en exclusiva" : "comprados"}</span></div>
        <div><b>{ganados + perdidos ? `${Math.round((ganados / (ganados + perdidos)) * 100)} %` : "—"}</b><span>tasa de éxito</span></div>
      </div>
      <p className="pf-help">Arrastra cada tarjeta a su columna (en el móvil, usa el desplegable de la tarjeta). Los cambios quedan en el historial.</p>
      <Kanban etapas={etapas} tarjetas={tarjetas} />
    </main>
  );
}
