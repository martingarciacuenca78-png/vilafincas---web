/* Fase 4 del CRM: plantillas, documentos y operaciones. Sin dependencias de servidor (se usa también en el navegador). */

export type Plantilla = { id: string; nombre: string; canal: "whatsapp" | "email"; asunto: string | null; texto: string; orden: number };

/** Rellena {nombre} {piso} {precio} {enlace} {agente} {fecha}. Los huecos sin dato quedan como [piso] para completarlos a mano. */
export function rellenar(texto: string, vars: Record<string, string | null | undefined>): string {
  return texto.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] || `[${k}]`);
}

export const TIPOS_DOC = {
  dni: "DNI / NIE", nota_simple: "Nota simple", encargo: "Hoja de encargo", arras: "Contrato de arras", escritura: "Escritura",
  certificado: "Certificado energético", valoracion: "Valoración", otro: "Otro",
} as const;
export type Documento = { id: string; created_at: string; nombre: string; tipo: keyof typeof TIPOS_DOC; tamano: number | null; subido_por: string | null };

export const ESTADOS_OP = { reservada: "Reservada", arras: "Arras firmadas", escriturada: "Escriturada", cobrada: "Cobrada", caida: "Caída" } as const;
export type EstadoOp = keyof typeof ESTADOS_OP;
export type Operacion = {
  id: string; created_at: string; piso_id: string | null; titulo: string; vendedor_id: string | null; comprador_id: string | null; agente_id: string | null;
  precio: number | null; comision_pct: number | null; comision_fija: number | null; reparto_agente_pct: number | null; estado: EstadoOp;
  fecha_arras: string | null; fecha_escritura: string | null; fecha_cobro: string | null; notas: string | null;
};
/** Honorarios de la agencia: fijos si los hay; si no, % del precio. */
export const comision = (o: Pick<Operacion, "precio" | "comision_pct" | "comision_fija">) =>
  o.comision_fija ?? (o.precio && o.comision_pct ? Math.round((o.precio * Number(o.comision_pct)) / 100) : 0);
export const parteAgente = (o: Operacion) => (o.reparto_agente_pct ? Math.round((comision(o) * Number(o.reparto_agente_pct)) / 100) : 0);

/** CSV sencillo (coma o punto y coma, comillas dobles). */
export function parseCSV(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primera = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ";" : primera.includes("\t") ? "\t" : ",";
  const filas: string[][] = [];
  let fila: string[] = [], campo = "", comillas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (comillas) {
      if (ch === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo); campo = "";
      if (fila.some((c) => c.trim())) filas.push(fila);
      fila = [];
    } else campo += ch;
  }
  fila.push(campo);
  if (fila.some((c) => c.trim())) filas.push(fila);
  return filas;
}

export const csvCelda = (v: unknown) => {
  const s = v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v);
  return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
