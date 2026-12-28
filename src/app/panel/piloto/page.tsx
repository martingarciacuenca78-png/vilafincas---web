import type { Metadata } from "next";
import Link from "next/link";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { desdeAhora, hace } from "@/lib/crm";
import { ajustesPiloto, emailClientes } from "@/lib/reservas";
import PanelNav from "../PanelNav";
import { guardarPiloto } from "../piloto-actions";
import s from "./piloto.module.css";

export const metadata: Metadata = { title: "Piloto automático · Panel Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

type Log = { id: number; created_at: string; accion: string; texto: string; contacto_id: string | null };
const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const CAPTA = new Set(["reserva_valoracion"]);

export default async function Piloto({ searchParams }: PageProps<"/panel/piloto">) {
  await requireSession();
  const sp = await searchParams;
  const db = supabaseAdmin();
  const desde = desdeAhora(-30 * 86_400_000);
  const n = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const cuenta = (t: string) => db.from(t).select("*", { count: "exact", head: true });
  const [a, mapa, val, cVal, busq, activas, env, gusta, vis, enc, pisos, { data: log }] = await Promise.all([
    ajustesPiloto(db),
    n(cuenta("leads").eq("origen", "valorador:mapa").gte("created_at", desde)),
    n(cuenta("leads").gte("created_at", desde)),
    n(cuenta("citas").eq("web", true).eq("tipo", "valoracion").gte("created_at", desde)),
    n(cuenta("busquedas").gte("created_at", desde)),
    n(cuenta("busquedas").is("baja_at", null)),
    n(cuenta("busqueda_pisos").gte("enviado_at", desde)),
    n(cuenta("busqueda_pisos").eq("reaccion", "gusta").gte("reaccion_at", desde)),
    n(cuenta("citas").eq("web", true).eq("tipo", "visita").gte("created_at", desde)),
    n(cuenta("citas").eq("opinion", "encanta").gte("inicio_at", desde)),
    n(cuenta("pisos").eq("estado", "publicado")),
    db.from("piloto_log").select("id,created_at,accion,texto,contacto_id").order("created_at", { ascending: false }).limit(40),
  ]);
  const lineas = (log ?? []) as Log[];
  const faltan = [
    !emailClientes() && { t: "Emails a clientes parados", d: "Falta conectar el dominio de la agencia. Hasta entonces no salen avisos de pisos, recordatorios ni opiniones." },
    pisos === 0 && { t: "No hay ningún piso publicado", d: "Sin pisos no hay nada que cruzar ni visitas que reservar.", h: "/panel/pisos" },
    !process.env.CRON_SECRET && { t: "La tarea diaria no está activada", d: "Falta la clave CRON_SECRET en Vercel." },
    !process.env.ANTHROPIC_API_KEY && { t: "El asistente de IA de la web está apagado", d: "Falta la clave de Anthropic en Vercel." },
  ].filter(Boolean) as { t: string; d: string; h?: string }[];

  return (
    <main className="panel">
      <PanelNav active="/panel/piloto" />
      <h1>Piloto automático</h1>
      {!a && <p className="panel-error">Falta activarlo: ejecuta en Supabase el SQL 0015_piloto_automatico.sql.</p>}
      {sp.ok === "1" && <p className="crm-ok">Ajustes guardados ✓</p>}
      {sp.ok === "0" && <p className="panel-error">No se han podido guardar los ajustes.</p>}

      <div className={s.lineas}>
        {([["Captar propietarios", [[mapa, "desde el mapa 3D"], [val, "valoraciones pedidas"], [cVal, "citas de valoración"]], "/mapa", "Abrir el mapa"],
          ["Vender pisos", [[busq, "búsquedas nuevas"], [env, "pisos enviados"], [gusta, "me gusta"], [vis, "visitas reservadas"], [enc, "les encanta"]], "/busco", "Abrir la búsqueda"]] as const).map(([t, pasos, href, txt]) => (
          <section key={t}>
            <header><h2>{t}</h2><a href={href} target="_blank">{txt}</a></header>
            <ol>{pasos.map(([x, l]) => <li key={l} className={x ? s.vivo : ""}><b>{x}</b><span>{l}</span></li>)}</ol>
          </section>
        ))}
        <p className="pf-help">Últimos 30 días. Hay {activas} {activas === 1 ? "comprador" : "compradores"} con la búsqueda activa y {pisos} {pisos === 1 ? "piso publicado" : "pisos publicados"}.</p>
      </div>

      {faltan.length > 0 && (
        <section className={s.faltan}><h2 className="pf-h">Para que vaya a tope</h2>
          <ul>{faltan.map((x) => <li key={x.t}><b>{x.h ? <Link href={x.h}>{x.t}</Link> : x.t}</b><span>{x.d}</span></li>)}</ul></section>
      )}

      <h2 className="pf-h">Lo que ha hecho solo</h2>
      {lineas.length ? (
        <ul className={s.diario}>{lineas.map((l) => (
          <li key={l.id} data-lado={CAPTA.has(l.accion) ? "capta" : "vende"} data-bien={["gusta", "opinion_encanta", "reserva_visita", "reserva_valoracion"].includes(l.accion)}>
            <time dateTime={l.created_at}>{hace(l.created_at)}</time>{l.contacto_id ? <Link href={`/panel/contactos/${l.contacto_id}`}>{l.texto}</Link> : <span>{l.texto}</span>}
          </li>))}</ul>
      ) : <p className="panel-empty">Todavía nada. En cuanto alguien use el mapa, pida avisos o reserve, lo verás aquí.</p>}

      {a && (
        <section className={`crm-box ${s.ajustes}`} id="ajustes">
          <h2 className="pf-h">Ajustes</h2>
          <form action={guardarPiloto}>
            <fieldset className="pf-extras"><legend>Qué hace solo</legend>
              {([["reservas", "Dejar reservar visitas y valoraciones por la web"], ["enviar_pisos", "Enviar pisos nuevos a los compradores"], ["recordar", "Recordar la cita el día antes"], ["opinion", "Pedir opinión tras la visita"]] as const).map(([k, l]) => (
                <label className="pf-chk" key={k}><input type="checkbox" name={k} defaultChecked={a[k]} />{l}</label>))}
            </fieldset>
            <fieldset className="pf-extras"><legend>Días de visita</legend>{DIAS.map((d, i) => <label className="pf-chk" key={d}><input type="checkbox" name={`d${i + 1}`} defaultChecked={a.dias.includes(i + 1)} />{d}</label>)}</fieldset>
            <div className="pf-grid">
              <label>Mañana, desde<input type="time" name="manana_de" defaultValue={a.manana_de} /></label>
              <label>Mañana, hasta<input type="time" name="manana_a" defaultValue={a.manana_a} /></label>
              <label>Minutos por cita<input type="number" name="duracion" min={15} max={180} defaultValue={a.duracion} /></label>
              <label>Tarde, desde<input type="time" name="tarde_de" defaultValue={a.tarde_de} /></label>
              <label>Tarde, hasta<input type="time" name="tarde_a" defaultValue={a.tarde_a} /></label>
              <label>Una cita cada (minutos)<input type="number" name="cada" min={15} max={240} defaultValue={a.cada} /></label>
              <label>Citas a la misma hora<input type="number" name="a_la_vez" min={1} max={20} defaultValue={a.a_la_vez} /></label>
              <label>Antelación mínima (horas)<input type="number" name="antelacion_h" min={0} max={168} defaultValue={a.antelacion_h} /></label>
            </div>
            <label className={s.cerrados}>Días cerrados<input name="cerrados" placeholder="Ej.: 08/09/2027, 10/09/2027" defaultValue={a.cerrados.map((d) => d.split("-").reverse().join("/")).join(", ")} /><span>Vacaciones y fiestas locales, separadas por comas. Los festivos de Cataluña ya se saltan solos.</span></label>
            <button className="btn" style={{ marginTop: 16 }}>Guardar</button>
          </form>
        </section>
      )}
    </main>
  );
}
