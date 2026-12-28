import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import Logo from "@/components/Logo";
import { UUID } from "@/lib/busquedas";
import { googleCalUrl } from "@/lib/crm";
import { supabaseAdmin, supabaseReady } from "@/lib/db";
import { cuando } from "@/lib/reservas";
import { SITE } from "@/lib/site";
import { anular, confirmar, opinar } from "./actions";
import s from "./cita.module.css";

export const metadata: Metadata = { title: "Tu cita · Vilafincas", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const instant = false;

const ahora = () => Date.now();

export default async function Cita({ params }: PageProps<"/cita/[token]">) {
  await connection();
  const { token } = await params;
  if (!UUID.test(token) || !supabaseReady()) notFound();
  const { data: c } = await supabaseAdmin().from("citas").select("tipo,titulo,inicio_at,fin_at,lugar,estado,confirmada_at,opinion,piso_id").eq("token", token).maybeSingle();
  if (!c) notFound();
  const pasada = Date.parse(c.fin_at) < ahora();
  const tel = SITE.telefono;
  return (
    <main className={s.cita}>
      <Link href="/" className="brand" aria-label="Vilafincas"><Logo /></Link>
      <div>
        {c.estado === "cancelada" ? (<><h1>Cita anulada</h1><p>Gracias por avisar. Si quieres otra hora, puedes reservarla cuando te venga bien.</p><Link className="btn" href="/pisos">Ver viviendas</Link></>)
          : pasada && c.tipo === "visita" && c.piso_id ? (c.opinion ? (<><h1>Gracias por <em>decírnoslo</em></h1><p>{c.opinion === "encanta" ? "Te llamamos hoy mismo para hablar de los siguientes pasos." : "Lo tenemos en cuenta para enseñarte pisos que encajen mejor."}</p></>) : (
            <><p className={s.que}>{c.titulo.replace(/^Visita: /, "")}</p><h1>¿Qué te <em>pareció?</em></h1>
              <form action={opinar} className={s.opinion}>
                <input type="hidden" name="t" value={token} />
                <label>¿Algo que quieras contarnos? (opcional)<textarea name="texto" rows={3} maxLength={1000} /></label>
                <div><button className="btn" name="v" value="encanta">Me encanta, quiero hablar</button><button className="btn ghost" name="v" value="dudas">Me lo estoy pensando</button><button className="btn ghost" name="v" value="no">No es para mí</button></div>
              </form></>))
          : (<><p className={s.que}>{c.titulo}</p><h1>{cuando(c.inicio_at)}</h1>{c.lugar && <p>{c.lugar}</p>}
              {pasada ? <p>Esta cita ya ha pasado.</p> : (
                <div className={s.botones}>
                  {c.confirmada_at ? <p className={s.ok}>Confirmada. Nos vemos allí.</p> : <form action={confirmar}><input type="hidden" name="t" value={token} /><button className="btn">Confirmo que voy</button></form>}
                  <a className="btn ghost" href={googleCalUrl({ titulo: c.titulo, inicio_at: c.inicio_at, fin_at: c.fin_at, lugar: c.lugar, notas: null })} target="_blank" rel="noopener noreferrer">Añadir al calendario</a>
                  <details><summary>No puedo ir</summary><form action={anular}><input type="hidden" name="t" value={token} /><button className="btn ghost">Anular la cita</button></form></details>
                </div>)}</>)}
      </div>
      {tel && <p className={s.tel}>¿Dudas? <a href={`tel:+34${tel.replace(/\s/g, "")}`}>{tel}</a></p>}
    </main>
  );
}
