import type { SupabaseClient } from "@supabase/supabase-js";
import { candidatos, resumenBusqueda, type FilaBusqueda, type Reaccion } from "./busquedas";
import { inicioDia } from "./crm";
import { pisosEnVenta } from "./cruce-data";
import { agencyEmails, esc, sendEmail, siteUrl } from "./email";
import { ajustesPiloto, anotar, boton, carta, cuando, emailClientes } from "./reservas";

const DIA = 86_400_000;
type Contacto = { nombre: string; email: string | null };
type FilaCita = { id: string; token: string; tipo: string; titulo: string; inicio_at: string; lugar: string | null; contacto_id: string | null; piso_id: string | null; contactos: Contacto | null };
const COLS = "id,token,tipo,titulo,inicio_at,lugar,contacto_id,piso_id,contactos(nombre,email)";
const pila = (n: string) => esc(n.trim().split(/\s+/)[0] ?? "");

/**
 * Lo que la máquina hace sola cada mañana (cron de las 9:00). Solo escribe a clientes si hay dominio propio (LEAD_FROM_EMAIL)
 * y solo a quien lo ha pedido: compradores que confirmaron sus avisos y personas con una cita.
 */
export async function pilotoDiario(db: SupabaseClient): Promise<{ pisos: number; recordatorios: number; opiniones: number }> {
  const r = { pisos: 0, recordatorios: 0, opiniones: 0 };
  const a = await ajustesPiloto(db);
  if (!a || !emailClientes()) return r;
  if (a.enviar_pisos) r.pisos = await enviarPisos(db);
  if (a.recordar) r.recordatorios = await recordar(db);
  if (a.opinion) r.opiniones = await pedirOpinion(db);
  return r;
}

/** Pisos que encajan y aún no se le han enviado: un solo email por comprador y día, con 4 pisos como mucho. */
async function enviarPisos(db: SupabaseClient): Promise<number> {
  const { data } = await db.from("busquedas").select("*").not("confirmada_at", "is", null).is("baja_at", null).gte("created_at", new Date(Date.now() - 365 * DIA).toISOString()).limit(2000);
  const bs = (data ?? []) as FilaBusqueda[];
  if (!bs.length) return 0;
  const [pisos, { data: rel }] = await Promise.all([pisosEnVenta(db), db.from("busqueda_pisos").select("busqueda_id,piso_id,enviado_at,reaccion").limit(50000)]);
  const vistos = new Set<string>(); // si alguien pidió dos veces lo mismo, solo recibe un email
  let n = 0;
  for (const b of bs) {
    const suyos = (rel ?? []).filter((x) => x.busqueda_id === b.id) as Reaccion[];
    const nuevos = candidatos(b, pisos, suyos).filter((c) => !c.enviado && !c.reaccion && !vistos.has(`${b.email.toLowerCase()}|${c.piso.id}`)).slice(0, 4);
    if (!nuevos.length) continue;
    const enlace = `${siteUrl()}/para-ti/${b.token}`;
    const html = carta(`<p>Hola ${pila(b.nombre)},</p><p>${nuevos.length === 1 ? "Hay un piso que encaja" : `Hay ${nuevos.length} pisos que encajan`} con lo que buscas (${esc(resumenBusqueda(b))}):</p>
${nuevos.map(({ piso: p }) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 18px"><tr>${/^https:/.test(p.fotos[0] ?? "") ? `<td style="width:180px;padding-right:16px"><img src="${esc(p.fotos[0])}" width="180" alt="" style="display:block;border-radius:12px"></td>` : ""}
<td><b style="font-size:20px">${p.precio ? `${p.precio.toLocaleString("es-ES")} €` : "Consultar precio"}</b><br><a href="${siteUrl()}/pisos/${esc(p.slug)}" style="color:#18151d">${esc(p.titulo)}</a><br><span style="color:#666">${esc([p.barrio, p.municipio, p.habitaciones ? `${p.habitaciones} hab.` : null, p.m2 ? `${p.m2} m²` : null].filter(Boolean).join(" · "))}</span></td></tr></table>`).join("")}
<p>${boton(enlace, "Ver mi selección y reservar visita")}</p>`, `Recibes este email porque activaste los avisos de Vilafincas. <a href="${enlace}" style="color:#777">Parar los avisos</a>.`);
    const ok = await sendEmail({
      to: [b.email], replyTo: agencyEmails()[0], html, headers: { "List-Unsubscribe": `<${enlace}>` },
      subject: nuevos.length === 1 ? `Encaja contigo: ${nuevos[0].piso.titulo}` : `${nuevos.length} pisos que encajan contigo`,
    }).catch(() => false);
    if (!ok) continue;
    const ya = new Date().toISOString();
    for (const c of nuevos) vistos.add(`${b.email.toLowerCase()}|${c.piso.id}`);
    await Promise.all([
      db.from("busqueda_pisos").upsert(nuevos.map((c) => ({ busqueda_id: b.id, piso_id: c.piso.id, enviado_at: ya })), { onConflict: "busqueda_id,piso_id" }),
      db.from("contacto_pisos").upsert(nuevos.map((c) => ({ contacto_id: b.contacto_id, piso_id: c.piso.id, relacion: "enviado" })), { onConflict: "contacto_id,piso_id", ignoreDuplicates: true }),
      db.from("busquedas").update({ ultimo_envio_at: ya }).eq("id", b.id),
      db.from("actividades").insert({ contacto_id: b.contacto_id, tipo: "sistema", autor: "Piloto", texto: `Se le han enviado por email: ${nuevos.map((c) => c.piso.titulo).join(", ")}.` }),
      anotar(db, "pisos", `${b.nombre} ha recibido ${nuevos.length === 1 ? `«${nuevos[0].piso.titulo}»` : `${nuevos.length} pisos`} por email`, { contacto_id: b.contacto_id, piso_id: nuevos[0].piso.id }),
    ]);
    n += nuevos.length;
  }
  return n;
}

/** El día antes: recordatorio con botón para confirmar o anular. */
async function recordar(db: SupabaseClient): Promise<number> {
  const { data } = await db.from("citas").select(COLS).eq("estado", "pendiente").in("tipo", ["visita", "valoracion"]).is("recordatorio_at", null)
    .gte("inicio_at", inicioDia(1)).lt("inicio_at", inicioDia(2)).limit(200);
  let n = 0;
  for (const c of (data ?? []) as unknown as FilaCita[]) {
    if (!c.contactos?.email) continue;
    const ok = await sendEmail({
      to: [c.contactos.email], replyTo: agencyEmails()[0], subject: `Mañana nos vemos: ${cuando(c.inicio_at)}`,
      html: carta(`<p>Hola ${pila(c.contactos.nombre)},</p><p>Te recordamos la cita de mañana:</p><p style="font-size:19px"><b>${esc(cuando(c.inicio_at))}</b><br>${esc(c.titulo)}</p><p>${boton(`${siteUrl()}/cita/${c.token}`, "Confirmar o anular")}</p>`),
    }).catch(() => false);
    if (!ok) continue;
    await db.from("citas").update({ recordatorio_at: new Date().toISOString() }).eq("id", c.id);
    await anotar(db, "recordatorio", `Recordatorio a ${c.contactos.nombre}: ${c.titulo}`, { contacto_id: c.contacto_id, piso_id: c.piso_id });
    n++;
  }
  return n;
}

/** Al día siguiente de la visita: ¿qué te ha parecido? Si le encanta, tarea urgente para cerrar. */
async function pedirOpinion(db: SupabaseClient): Promise<number> {
  const { data } = await db.from("citas").select(COLS).in("estado", ["pendiente", "hecha"]).eq("tipo", "visita").not("piso_id", "is", null).is("opinion_pedida_at", null).is("opinion", null)
    .gte("inicio_at", inicioDia(-3)).lt("inicio_at", inicioDia(0)).limit(200);
  let n = 0;
  for (const c of (data ?? []) as unknown as FilaCita[]) {
    if (!c.contactos?.email) continue;
    const ok = await sendEmail({
      to: [c.contactos.email], replyTo: agencyEmails()[0], subject: "¿Qué te pareció el piso?",
      html: carta(`<p>Hola ${pila(c.contactos.nombre)},</p><p>¿Qué te pareció «${esc(c.titulo.replace(/^Visita: /, ""))}»? Es un toque y nos ayuda a afinar.</p><p>${boton(`${siteUrl()}/cita/${c.token}`, "Dar mi opinión")}</p>`),
    }).catch(() => false);
    if (!ok) continue;
    await db.from("citas").update({ opinion_pedida_at: new Date().toISOString() }).eq("id", c.id);
    await anotar(db, "opinion_pedida", `Se ha pedido opinión a ${c.contactos.nombre}: ${c.titulo}`, { contacto_id: c.contacto_id, piso_id: c.piso_id });
    n++;
  }
  return n;
}
