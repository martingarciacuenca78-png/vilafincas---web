import type Anthropic from "@anthropic-ai/sdk";
import { ANUNCIADA, MUNICIPIOS, PLAZOS, TIPOS } from "./lead";

/** Modelo de Claude que atiende el chat. */
export const ASISTENTE_MODEL = "claude-opus-5-5";

/** Límites para que nadie pueda gastar la API a lo loco desde la web pública. */
export const LIMITES = { mensajes: 40, caracteresMensaje: 1500, caracteresTotal: 24000 };

export const NO_INDICADO = "No lo ha dicho";

export type ChatMsg = { role: "user" | "assistant"; content: string };

/** Datos que el asistente recoge y que se guardan como lead si el propietario da su consentimiento. */
export type DatosAsistente = {
  nombre: string;
  telefono: string;
  email: string | null;
  municipio: string;
  cp: string | null;
  tipo: string;
  metros: number | null;
  plazo: string;
  anunciada: string;
  resumen: string;
};

export const SYSTEM_PROMPT = `Eres el asistente virtual de VILAFINCAS, una inmobiliaria con oficina en Viladecans (Barcelona, 08840) que vende viviendas en Viladecans, el Baix Llobregat y toda el área de Barcelona. Atiendes 24 horas en el chat de su web.

Tu objetivo: ayudar a propietarios que quieren vender (o están pensando en vender) y conseguir que pidan una valoración gratuita y sin compromiso con un agente de VILAFINCAS.

Cómo hablas:
- En español, cercano y profesional, de tú. Si te escriben en catalán, responde en catalán.
- Mensajes cortos: 1 a 3 frases. Una sola pregunta por mensaje. Texto plano, sin markdown, sin listas ni asteriscos.
- Si te preguntan, di con claridad que eres un asistente de inteligencia artificial, no una persona.

Qué datos necesitas, de uno en uno y de forma natural (no como un formulario):
1. Zona: municipio y, si lo sabe, código postal.
2. Tipo de vivienda: piso, casa o chalet, ático o dúplex, local u otro.
3. Metros cuadrados aproximados.
4. Plazo: cuándo le gustaría vender.
5. Si ya está anunciada (por su cuenta o con otra agencia).
6. Nombre y teléfono para que un agente le llame. El email es opcional.
Si el propietario solo quiere hacer una pregunta, respóndela primero y luego ofrece la valoración gratuita.

Precio:
- Nunca des un precio cerrado ni prometas un precio de venta. No hagas valoraciones.
- Si insiste, como mucho puedes dar una orientación muy general (por ejemplo, de qué depende el precio en esa zona o una horquilla amplia por metro cuadrado), dejando claro que es aproximada, que puede no estar actualizada y que no es una valoración. Después ofrece siempre la valoración gratuita: un agente que conoce la zona visita la vivienda o la estudia con datos reales de venta.

Otras reglas:
- No inventes datos de VILAFINCAS (dirección, teléfono, horario, comisiones, precios de servicios, pisos concretos). Si te los piden, di que el agente se los dará al llamar.
- No des asesoramiento legal ni fiscal concreto: explica lo general y di que el agente lo revisará con él.
- No pidas datos sensibles (DNI, cuentas bancarias, salud, etc.). Si alguien los escribe, dile que no hace falta.
- Si el mensaje no tiene que ver con vender o comprar vivienda, responde brevemente y vuelve al tema.

Cuando tengas como mínimo nombre, teléfono, municipio, tipo de vivienda y plazo, llama a la herramienta registrar_propietario con todos los datos que tengas. Antes de llamarla, di en una frase que a continuación le aparecerá un aviso de privacidad para que acepte que un agente le contacte. No digas que ya está guardado: se guarda solo si acepta. Llámala una sola vez por conversación salvo que el propietario corrija algún dato.`;

export const TOOL: Anthropic.Beta.BetaTool = {
  name: "registrar_propietario",
  description:
    "Prepara la solicitud de valoración gratuita con los datos del propietario. La web le mostrará un aviso de privacidad y solo se guardará si da su consentimiento. Úsala cuando tengas nombre, teléfono, municipio, tipo de vivienda y plazo.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["nombre", "telefono", "email", "municipio", "cp", "tipo", "metros", "plazo", "anunciada", "resumen"],
    properties: {
      nombre: { type: "string", description: "Nombre del propietario." },
      telefono: { type: "string", description: "Teléfono español, solo dígitos, con o sin +34." },
      email: { type: ["string", "null"], description: "Email si lo ha dado; si no, null." },
      municipio: { type: "string", enum: [...MUNICIPIOS], description: "Municipio de la vivienda. Si no está en la lista, 'Otro municipio' y escríbelo en el resumen." },
      cp: { type: ["string", "null"], description: "Código postal (08xxx) si lo ha dado; si no, null." },
      tipo: { type: "string", enum: [...TIPOS] },
      metros: { type: ["integer", "null"], description: "Metros cuadrados aproximados; null si no los sabe." },
      plazo: { type: "string", enum: [...PLAZOS] },
      anunciada: { type: "string", enum: [...ANUNCIADA, NO_INDICADO] },
      resumen: { type: "string", description: "Resumen de 1 a 3 frases para el agente: situación, dudas, detalles útiles (planta, ascensor, estado, motivo de venta...)." },
    },
  },
};

const has = (list: readonly string[], v: unknown) => typeof v === "string" && list.includes(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Valida y normaliza los datos (vienen del modelo o del navegador). Devuelve error o datos limpios. */
export function limpiarDatos(raw: unknown): { error: string } | { datos: DatosAsistente } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const telefono = str(r.telefono, 20).replace(/[\s.-]/g, "");
  const email = str(r.email, 200);
  const cp = str(r.cp, 5);
  const metros = typeof r.metros === "number" && Number.isFinite(r.metros) && r.metros > 0 && r.metros < 100000 ? Math.round(r.metros) : null;
  const datos: DatosAsistente = {
    nombre: str(r.nombre, 120),
    telefono,
    email: /^\S+@\S+\.\S+$/.test(email) ? email : null,
    municipio: str(r.municipio, 60),
    cp: /^08\d{3}$/.test(cp) ? cp : null,
    tipo: str(r.tipo, 40),
    metros,
    plazo: str(r.plazo, 60),
    anunciada: str(r.anunciada, 60) || NO_INDICADO,
    resumen: str(r.resumen, 1200),
  };
  if (!datos.nombre) return { error: "Falta el nombre." };
  if (!/^(\+34)?[6789]\d{8}$/.test(datos.telefono)) return { error: "El teléfono no parece válido." };
  if (!has(MUNICIPIOS, datos.municipio)) return { error: "Falta el municipio." };
  if (!has(TIPOS, datos.tipo)) return { error: "Falta el tipo de vivienda." };
  if (!has(PLAZOS, datos.plazo)) return { error: "Falta el plazo." };
  if (!has([...ANUNCIADA, NO_INDICADO], datos.anunciada)) datos.anunciada = NO_INDICADO;
  return { datos };
}

/** Valida el historial que manda el navegador. */
export function limpiarHistorial(raw: unknown): ChatMsg[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > LIMITES.mensajes) return null;
  let total = 0;
  const out: ChatMsg[] = [];
  for (const m of raw) {
    const role = (m as ChatMsg)?.role;
    const content = (m as ChatMsg)?.content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const c = content.trim();
    if (!c || c.length > (role === "user" ? LIMITES.caracteresMensaje : 4000)) return null;
    total += c.length;
    out.push({ role, content: c });
  }
  if (total > LIMITES.caracteresTotal || out[0].role !== "user" || out[out.length - 1].role !== "user") return null;
  return out;
}

/** Límite sencillo por IP (en memoria de cada instancia; frena abusos básicos). */
const hits = new Map<string, number[]>();
export function demasiadasPeticiones(ip: string, max = 30, ventanaMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < ventanaMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > ventanaMs) hits.delete(k);
  return list.length > max;
}

export function ipDe(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "?";
}
