/** Programa de referidos: textos y estados que también usa el navegador (sin código de servidor). */

export const CODIGO_RE = /^[a-z0-9-]{4,40}$/;
export const codigoValido = (v: unknown): string | null => {
  const c = typeof v === "string" ? v.trim().toLowerCase() : "";
  return CODIGO_RE.test(c) ? c : null;
};

export const ESTADOS_RECOMPENSA = {
  pendiente: "Pendiente de cerrar",
  a_entregar: "🎁 Toca entregarla",
  entregada: "Entregada ✓",
  no_aplica: "No aplica",
} as const;
export type EstadoRecompensa = keyof typeof ESTADOS_RECOMPENSA;

export const VIAS = { valorador: "Valorador de su enlace", formulario: "Formulario de su enlace", manual: "Apuntado a mano" } as const;

export type Ajustes = { recompensa: string | null; bases: string | null; mensaje: string | null };

/** Plantilla de bases con huecos entre [corchetes]: la agencia decide la recompensa y las condiciones. */
export const BASES_PLANTILLA = `1. Puede participar cualquier persona mayor de edad, sea o no cliente de Vilafincas.
2. La recomendación cuenta cuando la persona recomendada contacta con Vilafincas a través de tu enlace personal [o dice tu nombre al llamarnos] y [no estaba ya en contacto con nosotros].
3. Recompensa: [describe la recompensa, p. ej. tipo y valor del cheque regalo].
4. Se entrega cuando [se firme la escritura de compraventa / se firme el encargo de venta] de la vivienda de la persona recomendada, en un plazo de [X días].
5. [Límites: p. ej. una recompensa por cada vivienda vendida, no canjeable por otra cosa…]
6. Vilafincas puede cambiar o terminar el programa avisándolo en esta página. Las recomendaciones ya registradas mantienen las condiciones con las que se hicieron.
7. Tus datos y los de la persona recomendada se usan solo para gestionar el programa, según nuestra política de privacidad.`;

export const MENSAJE_DEFECTO = `¡Hola {nombre}! Muchas gracias por confiar en Vilafincas 😊
Si conoces a alguien que quiera vender (o comprar) una vivienda, recomiéndanos con tu enlace personal:
{enlace}
Si al final cerramos su operación, te llevas {recompensa} como agradecimiento. ¡Gracias!`;

/** Las bases solo se publican cuando no les queda ningún hueco [por rellenar]. */
export const basesListas = (b: string | null) => !!b?.trim() && !/\[[^\]]*\]/.test(b);
export const recompensaTexto = (a: Ajustes) => a.recompensa?.trim() || "un regalo de agradecimiento";
