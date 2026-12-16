/**
 * Radar de captación: entiende los emails que mandan los portales (alertas de anuncios y consultas de compradores).
 * Funciones puras para poder probarlas sin base de datos.
 */
import { MUNICIPIOS } from "./lead";

export type Portal = "idealista" | "fotocasa" | "habitaclia" | "pisos.com" | "milanuncios" | "otro";
export type EmailPortal = { messageId: string; from: string; subject: string; html?: string; text?: string; date?: string };

export type AnuncioDetectado = {
  portal: Portal; portal_id: string; url: string; titulo: string | null; municipio: string | null;
  precio: number | null; m2: number | null; habitaciones: number | null; particular: boolean | null; texto: string;
};
export type ConsultaDetectada = { portal: Portal; nombre: string; email: string; telefono: string; mensaje: string | null; referencia: string | null; anuncio: string | null };

export const ESTADOS_RADAR = { nuevo: "Nuevo", contactado: "Contactado", captado: "Captado", descartado: "Descartado" } as const;
export type EstadoRadar = keyof typeof ESTADOS_RADAR;

const DOMINIOS: [RegExp, Portal][] = [
  [/idealista\./i, "idealista"], [/fotocasa\./i, "fotocasa"], [/habitaclia\./i, "habitaclia"],
  [/pisos\.com/i, "pisos.com"], [/milanuncios\./i, "milanuncios"],
];
export function portalDe(s: string): Portal {
  for (const [re, p] of DOMINIOS) if (re.test(s)) return p;
  return "otro";
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", ordf: "ª", ordm: "º", sup2: "²" };
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z0-9]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}
/** HTML → texto plano, conservando saltos de bloque. */
export function htmlATexto(html: string): string {
  return decodeEntities(
    html.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/(p|div|tr|td|li|h\d|table)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  ).replace(/[ \t ]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

/** Algunos emails envuelven los enlaces en redirecciones de seguimiento: buscamos la URL real dentro. */
function urlsCandidatas(href: string): string[] {
  const out = [href];
  let h = href;
  for (let i = 0; i < 3; i++) {
    try { const d = decodeURIComponent(h); if (d === h) break; h = d; out.push(h); } catch { break; }
  }
  return out;
}

/** Identificador del anuncio dentro de una URL de portal, o null si no es un anuncio. */
export function idAnuncio(url: string): { portal: Portal; id: string; url: string } | null {
  for (const u of urlsCandidatas(url)) {
    let m = u.match(/https?:\/\/(?:www\.)?idealista\.com\/inmueble\/(\d{5,})/i);
    if (m) return { portal: "idealista", id: m[1], url: `https://www.idealista.com/inmueble/${m[1]}/` };
    m = u.match(/https?:\/\/(?:www\.)?fotocasa\.es\/[^\s"'?#]*?\/(\d{6,})\/d\b/i);
    if (m) return { portal: "fotocasa", id: m[1], url: u.match(/https?:\/\/(?:www\.)?fotocasa\.es\/[^\s"'?#]*?\/\d{6,}\/d/i)![0] };
    m = u.match(/https?:\/\/(?:www\.)?habitaclia\.com\/[^\s"'?#]*?-i(\d{6,})\.htm/i);
    if (m) return { portal: "habitaclia", id: m[1], url: u.match(/https?:\/\/(?:www\.)?habitaclia\.com\/[^\s"'?#]*?-i\d{6,}\.htm/i)![0] };
    m = u.match(/https?:\/\/(?:www\.)?pisos\.com\/comprar\/[^\s"'?#]*?-(\d{6,}[_\d]*)\/?/i);
    if (m) return { portal: "pisos.com", id: m[1], url: u.match(/https?:\/\/(?:www\.)?pisos\.com\/comprar\/[^\s"'?#]+/i)![0] };
  }
  return null;
}

const num = (s: string) => Number(s.replace(/[.\s ]/g, ""));
export function precioDe(t: string): number | null {
  const m = t.match(/(\d{1,3}(?:[.\s ]\d{3})+|\d{5,7})\s*(?:€|eur)/i);
  const n = m ? num(m[1]) : NaN;
  return n >= 15000 && n <= 20000000 ? n : null;
}
export function m2De(t: string): number | null {
  const m = t.match(/(\d{2,4})\s*m(?:²|2|\b)/i);
  const n = m ? Number(m[1]) : NaN;
  return n >= 15 && n <= 5000 ? n : null;
}
export function habDe(t: string): number | null {
  const m = t.match(/(\d{1,2})\s*(?:hab\.?|habitaci|dormitori)/i);
  return m ? Number(m[1]) : null;
}
const MUNIS = (MUNICIPIOS as readonly string[]).filter((m) => m !== "Otro municipio");
const ALIAS: [RegExp, string][] = [
  [/\bsant boi\b/i, "Sant Boi de Llobregat"], [/\bel prat\b/i, "El Prat de Llobregat"], [/\bcornell[aà]\b/i, "Cornellà de Llobregat"],
  [/\bl'?hospitalet\b/i, "L'Hospitalet de Llobregat"], [/\bgav[aà]\b/i, "Gavà"],
];
export function municipioDe(t: string): string | null {
  const low = t.toLowerCase();
  for (const m of MUNIS) if (low.includes(m.toLowerCase())) return m;
  for (const [re, m] of ALIAS) if (re.test(t)) return m;
  return null;
}

/** Saca los anuncios de un email de alerta. Busca enlaces a fichas y lee el texto de la "tarjeta" de cada uno. */
export function anunciosDe(e: EmailPortal): AnuncioDetectado[] {
  const html = e.html ?? "";
  type Hit = { key: string; id: NonNullable<ReturnType<typeof idAnuncio>>; pos: number; end: number; anchor: string };
  const hits: Hit[] = [];
  if (html) {
    for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      const id = idAnuncio(decodeEntities(m[1]));
      if (id) hits.push({ key: `${id.portal}:${id.id}`, id, pos: m.index ?? 0, end: (m.index ?? 0) + m[0].length, anchor: htmlATexto(m[2]) });
    }
  } else if (e.text) {
    for (const m of e.text.matchAll(/https?:\/\/\S+/g)) {
      const id = idAnuncio(m[0]);
      if (id) hits.push({ key: `${id.portal}:${id.id}`, id, pos: m.index ?? 0, end: (m.index ?? 0) + m[0].length, anchor: "" });
    }
  }
  const fuente = html || e.text || "";
  // Agrupar enlaces por anuncio, en orden de aparición.
  const grupos: { key: string; id: Hit["id"]; first: number; last: number; anchors: string[] }[] = [];
  for (const h of hits) {
    const g = grupos.find((x) => x.key === h.key);
    if (g) { g.last = h.end; if (h.anchor) g.anchors.push(h.anchor); }
    else grupos.push({ key: h.key, id: h.id, first: h.pos, last: h.end, anchors: h.anchor ? [h.anchor] : [] });
  }
  return grupos.slice(0, 60).map((g, i) => {
    const desde = Math.max(g.first - 300, i > 0 ? grupos[i - 1].last : 0);
    const hasta = i + 1 < grupos.length ? grupos[i + 1].first : g.last + 2500;
    const limpiar = (x: string) => (html ? htmlATexto(x.replace(/^[^<]*>/, "")) : x);
    // Los datos de la tarjeta suelen ir después del enlace; lo de antes solo como último recurso.
    const post = limpiar(fuente.slice(g.first, hasta)), pre = limpiar(fuente.slice(desde, g.first));
    const trozo = `${pre}\n${post}`;
    const de = <T,>(f: (t: string) => T | null) => f(post) ?? f(pre);
    const lineas = [...g.anchors, ...post.split("\n")].map((l) => l.trim()).filter((l) => l.length > 3);
    const titulo = lineas.find((l) => /(piso|casa|chalet|ático|atico|dúplex|duplex|apartamento|estudio|planta baja|vivienda|loft|adosad|finca|torre)/i.test(l) && l.length < 160) ?? null;
    return {
      portal: g.id.portal, portal_id: g.id.id, url: g.id.url, titulo,
      municipio: de(municipioDe) ?? municipioDe(e.subject), precio: de(precioDe), m2: de(m2De), habitaciones: de(habDe),
      particular: /particular/i.test(post) ? true : /profesional|inmobiliaria|agencia/i.test(post) ? false : null,
      texto: post.slice(0, 700) || trozo.slice(0, 700),
    };
  });
}

const DOMINIO_PORTAL = /(idealista|fotocasa|habitaclia|pisos\.com|milanuncios|adevinta|scmspain|google|gmail\.com\/mail|example)\./i;

/** ¿Es un email de un comprador interesado en un anuncio nuestro? Devuelve sus datos o null. */
export function consultaDe(e: EmailPortal): ConsultaDetectada | null {
  const texto = e.text?.trim() || htmlATexto(e.html ?? "");
  const asuntoYTexto = `${e.subject}\n${texto}`;
  if (!/(mensaje|contacto|interesad|consulta|pregunta|solicitud|petici[oó]n|visita|te ha escrito|ha contactado|quiere informaci)/i.test(asuntoYTexto)) return null;
  if (/(alerta|nuevos? (pisos|anuncios|inmuebles)|bajada de precio|han bajado|tu b[uú]squeda)/i.test(e.subject)) return null;
  const emails = [...texto.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0]).filter((x) => !DOMINIO_PORTAL.test(x.split("@")[1] + "."));
  const tels = [...texto.matchAll(/(?:\+34[\s.]?)?([6789]\d{2}[\s.]?\d{2,3}[\s.]?\d{2,3}[\s.]?\d{0,2})/g)]
    .map((m) => m[1].replace(/[\s.]/g, "")).filter((t) => /^[6789]\d{8}$/.test(t));
  if (!emails.length && !tels.length) return null;
  const campo = (re: RegExp) => texto.match(re)?.[1]?.trim() || null;
  let nombre = campo(/(?:^|\n)\s*nombre\s*[:\-]\s*([^\n]{2,80})/i)
    ?? campo(/(?:^|\n)\s*([A-ZÁÉÍÓÚÑ][^\n@]{1,60}?)\s+(?:te ha (?:enviado|escrito)|ha contactado|est[aá] interesad)/)
    ?? campo(/de\s+([A-ZÁÉÍÓÚÑ][\wáéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+)?)/);
  if (!nombre && emails[0]) nombre = emails[0].split("@")[0].replace(/[._\d]+/g, " ").trim();
  const mensaje = campo(/(?:^|\n)\s*(?:mensaje|comentario|consulta)\s*[:\-]\s*([\s\S]{2,1200}?)(?:\n\s*\n|\n\s*(?:nombre|tel[eé]fono|email|e-mail|correo)\s*:|$)/i);
  const referencia = campo(/ref(?:erencia)?\.?\s*(?:del anuncio|interna)?\s*[:#]?\s*([A-Z0-9][\w-]{1,30})/i);
  const anuncio = anunciosDe(e)[0]?.url ?? null;
  return {
    portal: portalDe(`${e.from} ${texto.slice(0, 2000)}`), nombre: (nombre ?? "Interesado").slice(0, 120),
    email: emails[0] ?? "", telefono: tels[0] ?? "", mensaje: mensaje?.slice(0, 1500) ?? null, referencia, anuncio,
  };
}

/** Clasifica y extrae lo que haya en el email. */
export function analizar(e: EmailPortal): { tipo: "consulta"; consulta: ConsultaDetectada } | { tipo: "alerta"; anuncios: AnuncioDetectado[] } | { tipo: "otro" } {
  const c = consultaDe(e);
  if (c) return { tipo: "consulta", consulta: c };
  const a = anunciosDe(e);
  if (a.length) return { tipo: "alerta", anuncios: a };
  return { tipo: "otro" };
}

/** Script de Google Apps Script que revisa el Gmail cada 5 minutos y envía al panel los emails de los portales. */
export function scriptGmail(url: string, secreto: string): string {
  return `// Vilafincas · Radar de portales (pegar en script.google.com)
const URL_RADAR = ${JSON.stringify(url)};
const CLAVE = ${JSON.stringify(secreto)};
const BUSQUEDA = 'from:(idealista.com OR fotocasa.es OR habitaclia.com OR pisos.com OR milanuncios.com) newer_than:3d -label:vf-radar';

function revisarPortales() {
  const etiqueta = GmailApp.getUserLabelByName('vf-radar') || GmailApp.createLabel('vf-radar');
  const hilos = GmailApp.search(BUSQUEDA, 0, 25);
  for (const hilo of hilos) {
    let ok = true;
    for (const m of hilo.getMessages()) {
      const r = UrlFetchApp.fetch(URL_RADAR, {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + CLAVE },
        payload: JSON.stringify({
          messageId: m.getId(), from: m.getFrom(), subject: m.getSubject(), date: m.getDate().toISOString(),
          html: m.getBody().slice(0, 400000), text: m.getPlainBody().slice(0, 100000),
        }),
      });
      if (r.getResponseCode() >= 300) { ok = false; console.log('Error ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200)); }
    }
    if (ok) hilo.addLabel(etiqueta);
  }
}

// Ejecuta esta función UNA vez: crea el aviso automático cada 5 minutos.
function instalar() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('revisarPortales').timeBased().everyMinutes(5).create();
  revisarPortales();
}
`;
}
