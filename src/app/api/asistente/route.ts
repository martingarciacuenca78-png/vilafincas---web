import Anthropic from "@anthropic-ai/sdk";
import { ASISTENTE_MODEL, SYSTEM_PROMPT, TOOL, demasiadasPeticiones, ipDe, limpiarDatos, limpiarHistorial } from "@/lib/asistente";

// Respuesta en streaming (NDJSON): {t:"text",v} · {t:"contacto",datos} · {t:"error",v} · {t:"fin"}
export const maxDuration = 60;

const enc = new TextEncoder();
const line = (o: unknown) => enc.encode(JSON.stringify(o) + "\n");

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "El asistente aún no está activado." }, { status: 503 });
  }
  if (demasiadasPeticiones(ipDe(request))) {
    return Response.json({ error: "Has enviado muchos mensajes seguidos. Espera unos minutos, por favor." }, { status: 429 });
  }
  let body: { messages?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const messages = limpiarHistorial(body.messages);
  if (!messages) return Response.json({ error: "La conversación es demasiado larga o no es válida. Recarga la página para empezar otra." }, { status: 400 });

  const client = new Anthropic();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const s = client.beta.messages.stream({
          model: ASISTENTE_MODEL,
          max_tokens: 4000,
          // Chat sencillo: esfuerzo bajo = respuestas rápidas y baratas.
          output_config: { effort: "low" },
          // Si el modelo rechaza algo por seguridad, la API reintenta con el modelo recomendado.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          cache_control: { type: "ephemeral" },
          system: SYSTEM_PROMPT,
          tools: [TOOL],
          messages,
        });
        for await (const ev of s) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") controller.enqueue(line({ t: "text", v: ev.delta.text }));
        }
        const msg = await s.finalMessage();
        if (msg.stop_reason === "refusal") {
          controller.enqueue(line({ t: "error", v: "No puedo ayudarte con eso. Si quieres, te ayudo con la venta de tu vivienda." }));
        } else {
          const tool = msg.content.find((b) => b.type === "tool_use" && b.name === TOOL.name);
          if (tool && tool.type === "tool_use") {
            const r = limpiarDatos(tool.input);
            if ("datos" in r) controller.enqueue(line({ t: "contacto", datos: r.datos }));
            else console.warn("[asistente] datos incompletos del modelo:", r.error);
          }
        }
        controller.enqueue(line({ t: "fin" }));
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) console.error("[asistente] límite de la API de Claude");
        else if (e instanceof Anthropic.AuthenticationError) console.error("[asistente] ANTHROPIC_API_KEY no válida");
        else if (e instanceof Anthropic.APIError) console.error("[asistente] error de la API", e.status, e.message);
        else console.error("[asistente] error", e);
        controller.enqueue(line({ t: "error", v: "Ahora mismo no puedo responder. Déjanos tus datos en el formulario y te llamamos." }));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
