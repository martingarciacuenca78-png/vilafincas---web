export const MOTIVOS = { visita: "Quiero visitarlo", info: "Quiero más información", general: "Consulta general" } as const;
export type Motivo = keyof typeof MOTIVOS;
export const ESTADOS_MSG = ["nuevo", "contactado", "cerrado"] as const;
export type EstadoMsg = (typeof ESTADOS_MSG)[number];
export const ESTADO_MSG_LABEL: Record<EstadoMsg, string> = { nuevo: "Nuevo", contactado: "Contactado", cerrado: "Cerrado" };

export type Mensaje = {
  nombre: string; telefono: string; email: string; mensaje: string; motivo: Motivo; piso: string | null; consentimiento: boolean;
};

export function validateMensaje(m: Partial<Mensaje>): string | null {
  if (!m.nombre?.trim() || m.nombre.length > 120) return "Escribe tu nombre.";
  if (!/^(\+34)?[6789]\d{8}$/.test(m.telefono ?? "")) return "Escribe un teléfono válido.";
  if (!/^\S+@\S+\.\S+$/.test(m.email ?? "") || (m.email ?? "").length > 200) return "Escribe un email válido.";
  if ((m.mensaje ?? "").length > 3000) return "El mensaje es demasiado largo.";
  if (!m.motivo || !(m.motivo in MOTIVOS)) return "Elige un motivo.";
  if (m.consentimiento !== true) return "Necesitamos tu consentimiento para contactarte.";
  return null;
}
