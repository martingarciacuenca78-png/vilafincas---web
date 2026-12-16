import type { SupabaseClient } from "@supabase/supabase-js";
import { agencyEmails, esc, sendEmail, siteUrl } from "./email";
import { SITE } from "./site";

/**
 * Informe semanal al propietario de cada piso en venta.
 * Junta lo que ya hay en el CRM (visitas del anuncio, interesados, visitas hechas y su opinión,
 * mercado de la zona) y una recomendación de la agencia. Nunca muestra nombres de compradores.
 */

const DIA = 24 * 60 * 60 * 1000;
const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("es-ES");
const fecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });
const fechaDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });

export type Comparable = { titulo: string; precio: number; m2: number | null; habitaciones: number | null; bajada: boolean; fuente: "vilafincas" | "portal" };

export type InformeDatos = {
  piso: {
    id: string; slug: string; titulo: string; municipio: string; barrio: string | null; precio: number | null; m2: number | null;
    habitaciones: number | null; fotos: number; tour: boolean; estado: string; publicado_at: string | null;
    informe_activo: boolean; informe_nota: string | null; informe_nota_at: string | null;
  };
  propietario: { id: string; nombre: string; email: string | null } | null;
  desde: string; hasta: string;
  vistas: { semana: number; anterior: number; total: number; medido: boolean };
  interesados: { semana: number; total: number; enviados: number; ofertas: number };
  visitas: { semana: number; total: number; opiniones: { id: string; dia: string; texto: string }[]; proximas: string[] };
  zona: { eurM2: number | null; fuente: string | null; pisoEurM2: number | null; difPct: number | null; bajadas30: number; anuncios30: number; comparables: Comparable[] };
  recomendaciones: string[];
  ultimoEnvio: { created_at: string; via: string; email: string | null } | null;
};

const contar = (r: { count: number | null }) => r.count ?? 0;
const sinNombre = (t: string) => t.replace(/\s+/g, " ").trim();

/** Recoge todos los datos del informe de un piso (últimos 7 días). Devuelve null si el piso no existe. */
export async function datosInforme(db: SupabaseClient, pisoId: string, ahora = Date.now()): Promise<InformeDatos | null> {
  const { data: p } = await db.from("pisos").select("*").eq("id", pisoId).maybeSingle();
  if (!p) return null;
  const desde = new Date(ahora - 7 * DIA).toISOString();
  const desde14 = new Date(ahora - 14 * DIA);
  const desde30 = new Date(ahora - 30 * DIA).toISOString();
  const diaTxt = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(d);
  const hoy = diaTxt(new Date(ahora));
  const hace7 = diaTxt(new Date(ahora - 7 * DIA));

  const [vistasR, relsR, mensSemR, citasR, proxR, ultR] = await Promise.all([
    db.from("piso_vistas").select("dia,vistas").eq("piso_id", pisoId),
    db.from("contacto_pisos").select("contacto_id,relacion,created_at,updated_at").eq("piso_id", pisoId),
    db.from("mensajes").select("id", { count: "exact", head: true }).eq("piso_id", pisoId).gte("created_at", desde),
    db.from("citas").select("id,inicio_at,estado,opinion").eq("piso_id", pisoId).eq("tipo", "visita").eq("estado", "hecha"),
    db.from("citas").select("inicio_at").eq("piso_id", pisoId).eq("tipo", "visita").eq("estado", "pendiente")
      .gte("inicio_at", new Date(ahora).toISOString()).order("inicio_at").limit(5),
    db.from("informes_propietario").select("created_at,via,email").eq("piso_id", pisoId).order("created_at", { ascending: false }).limit(1),
  ]);

  // Visitas del anuncio en la web
  const vistasFilas = (vistasR.data ?? []) as { dia: string; vistas: number }[];
  const vSemana = vistasFilas.filter((v) => v.dia > hace7 && v.dia <= hoy).reduce((s, v) => s + v.vistas, 0);
  const vAnt = vistasFilas.filter((v) => v.dia > diaTxt(desde14) && v.dia <= hace7).reduce((s, v) => s + v.vistas, 0);
  const vTotal = vistasFilas.reduce((s, v) => s + v.vistas, 0);

  // Compradores interesados (sin nombres)
  const rels = (relsR.data ?? []) as { contacto_id: string; relacion: string; created_at: string; updated_at: string }[];
  const compradores = rels.filter((r) => r.relacion !== "propietario" && r.relacion !== "descartado");
  const intSemana = Math.max(compradores.filter((r) => r.created_at >= desde).length, contar(mensSemR));

  // Visitas hechas y lo que dijeron los compradores
  const citas = ((citasR.data ?? []) as { id: string; inicio_at: string; opinion: string | null }[])
    .sort((a, b) => b.inicio_at.localeCompare(a.inicio_at));
  const citasSemana = citas.filter((c) => c.inicio_at >= desde && c.inicio_at <= new Date(ahora).toISOString());

  // Propietario: contacto vinculado al piso como "propietario"
  const propId = rels.find((r) => r.relacion === "propietario")?.contacto_id;
  let propietario: InformeDatos["propietario"] = null;
  if (propId) {
    const { data: c } = await db.from("contactos").select("id,nombre,email").eq("id", propId).maybeSingle();
    if (c) propietario = { id: c.id, nombre: c.nombre, email: c.email };
  }

  // Mercado de la zona: precio de referencia, anuncios de portales (radar) y nuestros pisos parecidos
  const muni = String(p.municipio ?? "").trim();
  let { data: ref } = await db.from("precios_zona").select("eur_m2,fuente").ilike("municipio", muni).maybeSingle();
  if (!ref && muni.length > 3) ({ data: ref } = await db.from("precios_zona").select("eur_m2,fuente").ilike("municipio", `${muni}%`).limit(1).maybeSingle());
  const [radarR, nuestrosR] = await Promise.all([
    db.from("radar_anuncios").select("titulo,precio,precio_anterior,m2,habitaciones,bajadas,updated_at")
      .ilike("municipio", `%${muni}%`).gte("updated_at", desde30).not("precio", "is", null).limit(300),
    db.from("pisos").select("titulo,precio,m2,habitaciones").eq("municipio", muni).in("estado", ["publicado", "reservado"])
      .neq("id", pisoId).not("precio", "is", null).limit(50),
  ]);
  const radar = (radarR.error ? [] : radarR.data ?? []) as { titulo: string | null; precio: number; precio_anterior: number | null; m2: number | null; habitaciones: number | null; bajadas: number }[];
  const parecido = (m2: number | null, hab: number | null) =>
    (!p.habitaciones || !hab || Math.abs(hab - p.habitaciones) <= 1) && (!p.m2 || !m2 || Math.abs(m2 - p.m2) <= p.m2 * 0.3);
  const comparables: Comparable[] = [
    ...((nuestrosR.data ?? []) as { titulo: string; precio: number; m2: number | null; habitaciones: number | null }[])
      .filter((x) => parecido(x.m2, x.habitaciones)).map((x) => ({ ...x, bajada: false, fuente: "vilafincas" as const })),
    ...radar.filter((x) => parecido(x.m2, x.habitaciones))
      .map((x) => ({ titulo: x.titulo || "Vivienda en venta", precio: x.precio, m2: x.m2, habitaciones: x.habitaciones, bajada: x.bajadas > 0, fuente: "portal" as const })),
  ].sort((a, b) => Math.abs((a.m2 ?? 0) - (p.m2 ?? 0)) - Math.abs((b.m2 ?? 0) - (p.m2 ?? 0))).slice(0, 5);
  const pisoEurM2 = p.precio && p.m2 ? Math.round(p.precio / p.m2) : null;
  const eurM2 = ref?.eur_m2 ?? null;
  const difPct = pisoEurM2 && eurM2 ? Math.round(((pisoEurM2 - eurM2) / eurM2) * 100) : null;

  const d: InformeDatos = {
    piso: {
      id: p.id, slug: p.slug, titulo: p.titulo, municipio: p.municipio, barrio: p.barrio, precio: p.precio, m2: p.m2,
      habitaciones: p.habitaciones, fotos: (p.fotos ?? []).length, tour: !!p.tour_url, estado: p.estado, publicado_at: p.publicado_at ?? null,
      informe_activo: p.informe_activo !== false, informe_nota: p.informe_nota ?? null, informe_nota_at: p.informe_nota_at ?? null,
    },
    propietario,
    desde, hasta: new Date(ahora).toISOString(),
    vistas: { semana: vSemana, anterior: vAnt, total: vTotal, medido: !vistasR.error },
    interesados: {
      semana: intSemana, total: compradores.length,
      enviados: compradores.filter((r) => r.relacion === "enviado").length,
      ofertas: compradores.filter((r) => r.relacion === "oferta").length,
    },
    visitas: {
      semana: citasSemana.length, total: citas.length,
      opiniones: citasSemana.filter((c) => c.opinion?.trim()).map((c) => ({ id: c.id, dia: c.inicio_at, texto: sinNombre(c.opinion!) })),
      proximas: ((proxR.data ?? []) as { inicio_at: string }[]).map((c) => c.inicio_at),
    },
    zona: {
      eurM2, fuente: ref?.fuente ?? null, pisoEurM2, difPct,
      bajadas30: radar.filter((x) => x.bajadas > 0).length, anuncios30: radar.length, comparables,
    },
    recomendaciones: [],
    ultimoEnvio: (ultR.data?.[0] as InformeDatos["ultimoEnvio"]) ?? null,
  };
  d.recomendaciones = recomendacionesAuto(d);
  return d;
}

/** Recomendaciones automáticas a partir de los datos. La nota de la agencia, si existe, va delante. */
export function recomendacionesAuto(d: InformeDatos): string[] {
  const r: string[] = [];
  const semanas = d.piso.publicado_at ? (new Date(d.hasta).getTime() - new Date(d.piso.publicado_at).getTime()) / (7 * DIA) : 0;
  if (d.zona.difPct !== null && d.zona.difPct >= 10 && d.interesados.semana === 0 && semanas >= 3) {
    r.push(`El precio por metro (${eur.format(d.zona.pisoEurM2!)}/m²) está un ${d.zona.difPct}% por encima de la media de la zona y esta semana no ha habido interesados nuevos. Os proponemos revisar el precio para volver a aparecer en las búsquedas de los compradores.`);
  }
  if (d.vistas.semana >= 50 && d.interesados.semana === 0) {
    r.push("El anuncio se ve mucho, pero nadie pide información. Suele ser señal de que el precio o las fotos no convencen: lo revisamos juntos.");
  }
  if (d.piso.fotos < 10) r.push(`El anuncio tiene ${d.piso.fotos} foto${d.piso.fotos === 1 ? "" : "s"}. Con 15 o más fotos profesionales se reciben bastantes más contactos.`);
  if (!d.piso.tour) r.push("Añadir un tour virtual 3D ayuda a que vengan a visitarlo compradores más decididos.");
  if (d.visitas.total >= 5 && d.interesados.ofertas === 0) {
    r.push(`Ya se han hecho ${d.visitas.total} visitas sin ninguna oferta. Conviene repasar lo que han comentado los compradores y decidir si ajustar el precio o preparar mejor la vivienda (orden, luz, pequeños arreglos).`);
  }
  if (d.interesados.ofertas > 0) r.push(`Hay ${d.interesados.ofertas} oferta${d.interesados.ofertas > 1 ? "s" : ""} en estudio. Os llamaremos para comentarla${d.interesados.ofertas > 1 ? "s" : ""}.`);
  if (r.length === 0) r.push("Todo va según lo previsto: mantenemos el precio y seguimos con la difusión del anuncio.");
  return r.slice(0, 3);
}

const asunto = (d: InformeDatos) => `Informe semanal de tu vivienda · ${d.piso.titulo}`;
export const asuntoInforme = asunto;

/** Email HTML con la marca Vilafincas. Estilos en línea para que se vea bien en Gmail y Outlook. */
export function htmlInforme(d: InformeDatos): string {
  const nombre = d.propietario?.nombre.trim().split(/\s+/)[0] ?? "";
  const tel = process.env.AGENCIA_TELEFONO || SITE.telefono;
  const tend = d.vistas.semana - d.vistas.anterior;
  const kpi = (n: number | string, t: string, sub = "") =>
    `<td style="width:33%;padding:14px 8px;background:#fbf9f7;border-radius:12px;text-align:center;vertical-align:top">
<div style="font-size:30px;font-weight:700;color:#18151d">${n}</div><div style="font-size:13px;color:#6b6670">${t}</div>${sub ? `<div style="font-size:12px;color:#ff681d;margin-top:4px">${sub}</div>` : ""}</td>`;
  const recs = [...(d.piso.informe_nota ? [d.piso.informe_nota] : []), ...d.recomendaciones].slice(0, 3);
  const comp = d.zona.comparables.map((c) => `<tr>
<td style="padding:8px 6px;border-bottom:1px solid #f4efe9">${esc(c.titulo.slice(0, 60))}${c.bajada ? ' <span style="color:#ff681d;font-size:12px">↓ ha bajado</span>' : ""}<br><span style="font-size:12px;color:#6b6670">${[c.m2 && `${c.m2} m²`, c.habitaciones && `${c.habitaciones} hab.`].filter(Boolean).join(" · ")}</span></td>
<td style="padding:8px 6px;border-bottom:1px solid #f4efe9;text-align:right;white-space:nowrap"><b>${eur.format(c.precio)}</b>${c.m2 ? `<br><span style="font-size:12px;color:#6b6670">${eur.format(Math.round(c.precio / c.m2))}/m²</span>` : ""}</td></tr>`).join("");
  const lineaZona = d.zona.eurM2
    ? `Precio medio en ${esc(d.piso.municipio)}: <b>${eur.format(d.zona.eurM2)}/m²</b>${d.zona.pisoEurM2 ? `. Tu vivienda: <b>${eur.format(d.zona.pisoEurM2)}/m²</b>${d.zona.difPct !== null ? ` (${d.zona.difPct > 0 ? "+" : ""}${d.zona.difPct}%)` : ""}` : ""}.`
    : "";
  return `<div style="background:#f4efe9;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;color:#1d1d1f;font-size:15px;line-height:1.55">
<div style="background:#18151d;color:#fbf9f7;padding:22px 26px">
<img src="${siteUrl()}/marca/logo-blanco.png" width="176" height="32" alt="vilafincas" style="display:block;border:0;color:#fbf9f7;font-size:20px;font-weight:700">
<div style="font-size:13px;color:#cfcbd3;margin-top:2px">Informe semanal · del ${fecha.format(new Date(d.desde))} al ${fecha.format(new Date(d.hasta))}</div>
</div>
<div style="padding:22px 26px">
<p style="margin:0 0 6px">Hola${nombre ? ` ${esc(nombre)}` : ""},</p>
<p style="margin:0 0 18px">Así ha ido esta semana la venta de <b>${esc(d.piso.titulo)}</b> (${esc(d.piso.barrio ? `${d.piso.barrio}, ${d.piso.municipio}` : d.piso.municipio)}${d.piso.precio ? ` · ${eur.format(d.piso.precio)}` : ""}).</p>
<table role="presentation" cellspacing="6" cellpadding="0" style="width:100%;border-collapse:separate"><tr>
${kpi(num.format(d.vistas.semana), "visitas al anuncio en nuestra web", tend > 0 && d.vistas.anterior ? `+${num.format(tend)} vs. semana anterior` : "")}
${kpi(d.interesados.semana, "compradores interesados", d.interesados.total ? `${d.interesados.total} en total` : "")}
${kpi(d.visitas.semana, "visitas a la vivienda", d.visitas.total ? `${d.visitas.total} en total` : "")}
</tr></table>
${d.interesados.enviados ? `<p style="margin:16px 0 0">Además, hemos enviado tu vivienda a <b>${d.interesados.enviados}</b> comprador${d.interesados.enviados > 1 ? "es" : ""} de nuestra cartera que busca${d.interesados.enviados > 1 ? "n" : ""} algo así.</p>` : ""}
${d.visitas.proximas.length ? `<p style="margin:12px 0 0">📅 Próximas visitas: ${d.visitas.proximas.map((x) => fechaDia.format(new Date(x))).join(", ")}.</p>` : ""}
${d.visitas.opiniones.length ? `<h3 style="font-size:17px;margin:24px 0 8px">Qué dicen los compradores</h3>
${d.visitas.opiniones.map((o) => `<p style="margin:0 0 8px;padding:10px 14px;border-left:3px solid #ff681d;background:#fff4ee">“${esc(o.texto)}”<br><span style="font-size:12px;color:#6b6670">Visita del ${fechaDia.format(new Date(o.dia))}</span></p>`).join("")}` : ""}
${lineaZona || comp || d.zona.bajadas30 ? `<h3 style="font-size:17px;margin:24px 0 8px">Tu zona este mes</h3>
${lineaZona ? `<p style="margin:0 0 8px">${lineaZona}</p>` : ""}
${d.zona.anuncios30 ? `<p style="margin:0 0 8px">Hemos seguido <b>${d.zona.anuncios30}</b> anuncios en ${esc(d.piso.municipio)} en los últimos 30 días; <b>${d.zona.bajadas30}</b> ${d.zona.bajadas30 === 1 ? "ha" : "han"} bajado de precio.</p>` : ""}
${comp ? `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">${comp}</table><p style="font-size:12px;color:#6b6670;margin:6px 0 0">Viviendas parecidas en venta (metros y habitaciones similares).</p>` : ""}` : ""}
<h3 style="font-size:17px;margin:24px 0 8px">Nuestra recomendación</h3>
<div style="padding:12px 16px;background:#fbf9f7;border-radius:12px">${recs.map((x) => `<p style="margin:6px 0">• ${esc(x)}</p>`).join("")}</div>
<p style="margin:22px 0 0">Si tienes cualquier duda, responde a este email o llámanos.</p>
<p style="margin:16px 0 0">Un saludo,<br><b>Equipo Vilafincas</b>${tel ? `<br>📞 <a href="tel:${esc(tel.replace(/\s/g, ""))}" style="color:#ff681d">${esc(tel)}</a>` : ""}</p>
${d.piso.estado === "publicado" || d.piso.estado === "reservado" ? `<p style="margin:16px 0 0"><a href="${siteUrl()}/pisos/${esc(d.piso.slug)}" style="color:#ff681d">Ver tu anuncio en la web →</a></p>` : ""}
</div>
<div style="padding:14px 26px;background:#fbf9f7;font-size:12px;color:#6b6670">Recibes este informe porque Vilafincas gestiona la venta de tu vivienda. Si prefieres no recibirlo, responde a este email y lo quitamos.</div>
</div></div>`;
}

/** Versión en texto (para el botón "Abrir en mi email"). */
export function textoInforme(d: InformeDatos): string {
  const nombre = d.propietario?.nombre.trim().split(/\s+/)[0] ?? "";
  const recs = [...(d.piso.informe_nota ? [d.piso.informe_nota] : []), ...d.recomendaciones].slice(0, 3);
  return [
    `Hola${nombre ? ` ${nombre}` : ""},`, "",
    `Así ha ido esta semana la venta de ${d.piso.titulo}:`, "",
    `- Visitas al anuncio en nuestra web: ${d.vistas.semana}`,
    `- Compradores interesados: ${d.interesados.semana} (${d.interesados.total} en total)`,
    `- Visitas a la vivienda: ${d.visitas.semana} (${d.visitas.total} en total)`,
    ...(d.interesados.enviados ? [`- Enviada a ${d.interesados.enviados} comprador${d.interesados.enviados > 1 ? "es" : ""} de nuestra cartera`] : []),
    ...(d.visitas.opiniones.length ? ["", "Qué dicen los compradores:", ...d.visitas.opiniones.map((o) => `- "${o.texto}"`)] : []),
    ...(d.zona.eurM2 ? ["", `Precio medio en ${d.piso.municipio}: ${eur.format(d.zona.eurM2)}/m²${d.zona.pisoEurM2 ? `. Tu vivienda: ${eur.format(d.zona.pisoEurM2)}/m²` : ""}.`] : []),
    ...(d.zona.anuncios30 ? [`En los últimos 30 días, ${d.zona.bajadas30} de ${d.zona.anuncios30} anuncios de la zona ${d.zona.bajadas30 === 1 ? "ha" : "han"} bajado de precio.`] : []),
    "", "Nuestra recomendación:", ...recs.map((x) => `- ${x}`),
    "", "Un saludo,", "Equipo Vilafincas",
  ].join("\n");
}

/** Los informes salen solos a los propietarios solo con dominio propio en Resend (como el seguimiento). */
export const informesAutoActivos = () => !!process.env.LEAD_FROM_EMAIL && process.env.INFORME_PROPIETARIOS !== "off";

/** Envía un informe por email y lo apunta. */
export async function enviarInforme(db: SupabaseClient, d: InformeDatos, via: "auto" | "manual", por?: string): Promise<boolean> {
  const to = d.propietario?.email;
  if (!to) return false;
  const ok = await sendEmail({ to: [to], subject: asunto(d), html: htmlInforme(d), replyTo: agencyEmails()[0] });
  if (ok) await registrarInforme(db, d, via, por);
  return ok;
}

export async function registrarInforme(db: SupabaseClient, d: InformeDatos, via: "auto" | "manual" | "copia", por?: string) {
  const { error } = await db.from("informes_propietario").insert({
    piso_id: d.piso.id, email: d.propietario?.email ?? null, via, enviado_por: por ?? null,
    vistas: d.vistas.semana, interesados: d.interesados.semana, visitas: d.visitas.semana,
  });
  if (error) console.error("[informe-prop] registrar", error.code, error.message);
}

/**
 * Lunes (desde el cron): con dominio, envía el informe a cada propietario.
 * Sin dominio, avisa a la agencia de que los informes están listos para enviarlos ellos.
 */
export async function informesPropietarios(db: SupabaseClient, ahora = Date.now()): Promise<{ enviados: number; listos: number }> {
  const { data, error } = await db.from("pisos").select("id,titulo,informe_activo").in("estado", ["publicado", "reservado"]).limit(300);
  if (error) {
    if (error.code !== "42703") console.error("[informe-prop] pisos", error.code, error.message);
    return { enviados: 0, listos: 0 };
  }
  const auto = informesAutoActivos();
  let enviados = 0;
  const listos: { id: string; titulo: string; email: string | null }[] = [];
  for (const p of (data ?? []) as { id: string; titulo: string; informe_activo: boolean }[]) {
    if (p.informe_activo === false) continue;
    const d = await datosInforme(db, p.id, ahora);
    if (!d?.propietario) continue;
    if (d.ultimoEnvio && ahora - new Date(d.ultimoEnvio.created_at).getTime() < 5 * DIA) continue;
    if (auto && d.propietario.email) {
      if (await enviarInforme(db, d, "auto")) enviados++;
    } else listos.push({ id: p.id, titulo: p.titulo, email: d.propietario.email });
  }
  const to = agencyEmails();
  if (listos.length && to.length) {
    await sendEmail({
      to,
      subject: `${listos.length} informe${listos.length > 1 ? "s" : ""} semanal${listos.length > 1 ? "es" : ""} listo${listos.length > 1 ? "s" : ""} para los propietarios`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:560px">
<h2 style="margin:0 0 8px">Informes para los propietarios</h2>
<p style="margin:0 0 12px;color:#444">Ábrelos, revisa la recomendación y envíalos desde tu email (botón «Copiar» o «Abrir en mi email»).${auto ? "" : " Cuando tengamos el dominio propio se enviarán solos."}</p>
<ul>${listos.map((l) => `<li style="margin-bottom:6px"><a href="${siteUrl()}/panel/pisos/${l.id}/informe">${esc(l.titulo)}</a>${l.email ? "" : " <span style=\"color:#b5482a\">(falta el email del propietario)</span>"}</li>`).join("")}</ul>
</div>`,
    });
  }
  return { enviados, listos: listos.length };
}
