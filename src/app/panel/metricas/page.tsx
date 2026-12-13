import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { ETAPAS_CAPTACION, ETAPAS_VENTA, avisoSQL, desdeAhora, diaLocal, listUsuarios } from "@/lib/crm";
import PanelNav from "../PanelNav";

export const metadata: Metadata = { title: "Métricas · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

const PERIODOS = { "30": "30 días", "90": "3 meses", "365": "12 meses" } as const;
const ORIGEN: Record<string, string> = {
  "landing-vender": "Web · valoración", "web-mensaje": "Web · mensaje", asistente: "Asistente IA", manual: "Añadido a mano", web: "Web",
};
const mesFmt = new Intl.DateTimeFormat("es-ES", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Barras horizontales de una sola serie, con el número escrito al lado (sin leyenda: una serie). */
function Barras({ filas, sufijo = "" }: { filas: { label: string; n: number; href?: string }[]; sufijo?: string }) {
  const max = Math.max(1, ...filas.map((f) => f.n));
  if (filas.every((f) => f.n === 0)) return <p className="panel-empty">Sin datos en este periodo.</p>;
  return (
    <table className="crm-bars">
      <tbody>
        {filas.map((f) => (
          <tr key={f.label} title={`${f.label}: ${f.n}${sufijo}`}>
            <th scope="row">{f.href ? <Link href={f.href}>{f.label}</Link> : f.label}</th>
            <td>{f.n > 0 && <span className="crm-bar" style={{ width: `${(f.n / max) * 100}%` }} />}</td>
            <td className="crm-bar-n">{f.n}{sufijo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function Metricas({ searchParams }: PageProps<"/panel/metricas">) {
  await requireSession();
  const sp = await searchParams;
  const dias = (typeof sp.p === "string" && sp.p in PERIODOS ? sp.p : "30") as keyof typeof PERIODOS;
  const desde = desdeAhora(-Number(dias) * 86_400_000);
  const desde12m = desdeAhora(-365 * 86_400_000);
  const db = supabaseAdmin();

  const [cRes, todos, acts, tareas, citas, usuarios] = await Promise.all([
    db.from("contactos").select("id,created_at,tipo,origen").gte("created_at", desde12m).limit(10000),
    db.from("contactos").select("tipo,etapa,etapa_at").limit(10000),
    db.from("actividades").select("contacto_id,created_at,tipo,usuario_id").gte("created_at", desde12m).neq("tipo", "sistema").limit(20000),
    db.from("tareas").select("asignado_a,hecha_at").gte("hecha_at", desde).limit(10000),
    db.from("citas").select("usuario_id,tipo,estado,inicio_at,piso_id").gte("inicio_at", desde).lte("inicio_at", desdeAhora(0)).limit(10000),
    listUsuarios(db, false),
  ]);
  const error = cRes.error ?? todos.error;
  const contactos12 = cRes.data ?? [];
  const nuevos = contactos12.filter((c) => c.created_at >= desde);
  const actsTodas = acts.data ?? [];

  // Tiempo hasta el primer contacto real (llamada, WhatsApp…) de los contactos nuevos del periodo.
  const primera = new Map<string, string>();
  for (const a of actsTodas) if (!primera.has(a.contacto_id) || a.created_at < primera.get(a.contacto_id)!) primera.set(a.contacto_id, a.created_at);
  const esperas = nuevos.map((c) => primera.get(c.id) ? (new Date(primera.get(c.id)!).getTime() - new Date(c.created_at).getTime()) / 3_600_000 : null)
    .filter((h): h is number => h != null && h >= 0).sort((a, b) => a - b);
  const mediana = esperas.length ? esperas[Math.floor(esperas.length / 2)] : null;
  const sinAtender = nuevos.filter((c) => !primera.has(c.id)).length;
  const tiempoTxt = mediana == null ? "—" : mediana < 1 ? `${Math.max(1, Math.round(mediana * 60))} min` : mediana < 48 ? `${Math.round(mediana)} h` : `${Math.round(mediana / 24)} días`;

  const ts = todos.data ?? [];
  const exclusivas = ts.filter((c) => c.tipo === "propietario" && c.etapa === "exclusiva" && c.etapa_at >= desde).length;
  const ventas = ts.filter((c) => c.tipo !== "propietario" && c.etapa === "cerrado" && c.etapa_at >= desde).length;
  const citasHechas = (citas.data ?? []).filter((c) => c.estado === "hecha");

  // Contactos nuevos por mes (12 meses).
  const meses = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(`${diaLocal(desdeAhora(0)).slice(0, 7)}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (11 - i));
    return d.toISOString().slice(0, 7);
  });
  const porMes = meses.map((m) => ({ label: mesFmt.format(new Date(`${m}-15T12:00:00Z`)), n: contactos12.filter((c) => diaLocal(c.created_at).startsWith(m)).length }));

  const origenes = new Map<string, number>();
  for (const c of nuevos) origenes.set(c.origen ?? "web", (origenes.get(c.origen ?? "web") ?? 0) + 1);
  const porOrigen = [...origenes].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: ORIGEN[k] ?? k, n }));

  const embudo = (tipoProp: boolean, etapas: readonly { id: string; label: string }[], e: string) =>
    etapas.map((x) => ({ label: x.label, n: ts.filter((c) => (c.tipo === "propietario") === tipoProp && c.etapa === x.id).length, href: `/panel/embudo?e=${e}` }));

  // Actividad por persona en el periodo.
  const actsPeriodo = actsTodas.filter((a) => a.created_at >= desde);
  const gente = [...usuarios.map((u) => ({ id: u.id as string | null, nombre: u.nombre })), { id: null, nombre: "Administrador / sin usuario" }];
  const filasEquipo = gente.map((g) => ({
    nombre: g.nombre,
    llamadas: actsPeriodo.filter((a) => a.usuario_id === g.id && a.tipo === "llamada").length,
    whatsapp: actsPeriodo.filter((a) => a.usuario_id === g.id && a.tipo === "whatsapp").length,
    emails: actsPeriodo.filter((a) => a.usuario_id === g.id && a.tipo === "email").length,
    visitas: citasHechas.filter((c) => c.usuario_id === g.id && c.tipo === "visita").length,
    valoraciones: citasHechas.filter((c) => c.usuario_id === g.id && (c.tipo === "valoracion" || c.tipo === "captacion")).length,
    tareas: (tareas.data ?? []).filter((t) => t.asignado_a === g.id).length,
  })).filter((f) => f.llamadas + f.whatsapp + f.emails + f.visitas + f.valoraciones + f.tareas > 0);

  // Pisos con más visitas.
  const visitasPiso = new Map<string, number>();
  for (const c of citasHechas) if (c.tipo === "visita" && c.piso_id) visitasPiso.set(c.piso_id, (visitasPiso.get(c.piso_id) ?? 0) + 1);
  const topIds = [...visitasPiso].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const { data: pisosTop } = topIds.length ? await db.from("pisos").select("id,titulo").in("id", topIds.map(([id]) => id)) : { data: [] };
  const tituloDe = new Map((pisosTop ?? []).map((p) => [p.id, p.titulo]));

  return (
    <main className="panel">
      <PanelNav active="/panel/metricas" />
      <h1>Métricas</h1>
      <nav className="panel-tabs" aria-label="Periodo">
        {Object.entries(PERIODOS).map(([k, l]) => <Link key={k} href={`/panel/metricas?p=${k}`} className={dias === k ? "on" : ""}>Últimos {l}</Link>)}
      </nav>
      {error && <p className="panel-error">{avisoSQL(error.code)}</p>}

      <div className="crm-kpis">
        <div><b>{nuevos.length}</b><span>contactos nuevos</span></div>
        <div><b>{nuevos.filter((c) => c.tipo === "propietario").length}</b><span>propietarios nuevos</span></div>
        <div><b>{tiempoTxt}</b><span>tiempo hasta el primer contacto (mediana)</span></div>
        <div className={sinAtender ? "bad" : ""}><b>{sinAtender}</b><span>nuevos aún sin contactar</span></div>
        <div className="good"><b>{exclusivas}</b><span>exclusivas conseguidas</span></div>
        <div className="good"><b>{ventas}</b><span>compras cerradas</span></div>
        <div><b>{citasHechas.filter((c) => c.tipo === "visita").length}</b><span>visitas hechas</span></div>
        <div><b>{citasHechas.filter((c) => c.tipo === "valoracion" || c.tipo === "captacion").length}</b><span>valoraciones hechas</span></div>
      </div>

      <div className="crm-cols2">
        <section className="crm-box"><h2 className="pf-h">Contactos nuevos por mes</h2><Barras filas={porMes} /></section>
        <section className="crm-box"><h2 className="pf-h">De dónde vienen <small className="pf-help">últimos {PERIODOS[dias]}</small></h2><Barras filas={porOrigen} /></section>
        <section className="crm-box"><h2 className="pf-h">Embudo de captación <small className="pf-help">ahora mismo</small></h2><Barras filas={embudo(true, ETAPAS_CAPTACION, "captacion")} /></section>
        <section className="crm-box"><h2 className="pf-h">Embudo de venta <small className="pf-help">ahora mismo</small></h2><Barras filas={embudo(false, ETAPAS_VENTA, "venta")} /></section>
      </div>

      <section className="crm-box">
        <h2 className="pf-h">Actividad del equipo <small className="pf-help">últimos {PERIODOS[dias]}</small></h2>
        {filasEquipo.length === 0 ? <p className="panel-empty">Aún no hay actividad apuntada en este periodo.</p> : (
          <div className="crm-table-wrap">
            <table className="crm-table">
              <thead><tr><th>Persona</th><th>📞 Llamadas</th><th>💬 WhatsApp</th><th>✉️ Emails</th><th>🏠 Visitas</th><th>📐 Valoraciones</th><th>✓ Tareas hechas</th></tr></thead>
              <tbody>{filasEquipo.map((f) => (
                <tr key={f.nombre}><th scope="row">{f.nombre}</th><td>{f.llamadas}</td><td>{f.whatsapp}</td><td>{f.emails}</td><td>{f.visitas}</td><td>{f.valoraciones}</td><td>{f.tareas}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      {topIds.length > 0 && (
        <section className="crm-box">
          <h2 className="pf-h">Pisos con más visitas <small className="pf-help">últimos {PERIODOS[dias]}</small></h2>
          <Barras filas={topIds.map(([id, n]) => ({ label: tituloDe.get(id) ?? "Piso", n, href: `/panel/pisos/${id}` }))} />
        </section>
      )}
    </main>
  );
}
