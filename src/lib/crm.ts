import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "./admin";

export const TIPOS_CONTACTO = {
  propietario: "Propietario", comprador: "Comprador", inversor: "Inversor", inquilino: "Inquilino", colaborador: "Colaborador", otro: "Otro",
} as const;
export type TipoContacto = keyof typeof TIPOS_CONTACTO;

export const TIPOS_ACT = {
  llamada: { label: "Llamada", icon: "📞" },
  whatsapp: { label: "WhatsApp", icon: "💬" },
  email: { label: "Email", icon: "✉️" },
  visita: { label: "Visita", icon: "🏠" },
  reunion: { label: "Reunión", icon: "🤝" },
  valoracion: { label: "Valoración", icon: "📐" },
  nota: { label: "Nota", icon: "📝" },
  sistema: { label: "Automático", icon: "⚙️" },
} as const;
export type TipoAct = keyof typeof TIPOS_ACT;
/** Tipos que se pueden registrar a mano (el resto los pone el sistema). */
export const TIPOS_ACT_MANUAL = ["llamada", "whatsapp", "email", "visita", "reunion", "valoracion", "nota"] as const;

export const RESULTADOS = ["Hablado", "No contesta", "Buzón de voz", "Le interesa", "No le interesa", "Cita concertada", "Volver a llamar"] as const;

export type Usuario = { id: string; nombre: string; email: string; rol: "admin" | "agente"; activo: boolean };
export type Contacto = {
  id: string; created_at: string; updated_at: string; nombre: string; telefono: string | null; email: string | null; tipo: TipoContacto;
  asignado_a: string | null; origen: string | null; etiquetas: string[]; notas: string | null; ultima_actividad_at: string;
};
export type Actividad = {
  id: string; created_at: string; contacto_id: string; piso_id: string | null; usuario_id: string | null; autor: string | null;
  tipo: TipoAct; resultado: string | null; texto: string | null;
};
export type Tarea = {
  id: string; created_at: string; contacto_id: string | null; piso_id: string | null; titulo: string; detalle: string | null;
  vence_at: string; prioridad: "normal" | "alta"; asignado_a: string | null; creado_por: string | null; hecha_at: string | null;
};

export const CONTACTO_COLS = "id,created_at,updated_at,nombre,telefono,email,tipo,asignado_a,origen,etiquetas,notas,ultima_actividad_at";
export const TAREA_COLS = "id,created_at,contacto_id,piso_id,titulo,detalle,vence_at,prioridad,asignado_a,creado_por,hecha_at";

export async function listUsuarios(db: SupabaseClient, soloActivos = true): Promise<Usuario[]> {
  let q = db.from("usuarios").select("id,nombre,email,rol,activo").order("nombre");
  if (soloActivos) q = q.eq("activo", true);
  const { data } = await q;
  return (data ?? []) as Usuario[];
}

/** Apunta algo en el historial del contacto y actualiza su "última actividad". */
export async function logActividad(
  db: SupabaseClient, ses: Sesion,
  a: { contacto_id: string; tipo: TipoAct; texto?: string | null; resultado?: string | null; piso_id?: string | null },
) {
  const { error } = await db.from("actividades").insert({
    contacto_id: a.contacto_id, tipo: a.tipo, texto: a.texto || null, resultado: a.resultado || null, piso_id: a.piso_id || null,
    usuario_id: ses.usuarioId, autor: ses.nombre,
  });
  if (error) console.error("[crm] no se pudo registrar la actividad", error.code, error.message);
  await db.from("contactos").update({ ultima_actividad_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", a.contacto_id);
  return !error;
}

/* ---------- Fechas en hora de Madrid ---------- */
const TZ = "Europe/Madrid";
function offsetMin(d: Date): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(d).map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - d.getTime()) / 60000);
}
/** "2026-12-13T10:00" (hora de Madrid, de un <input type=datetime-local>) → ISO UTC. */
export function madridToISO(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(local)) return null;
  const guess = new Date(`${local.length === 10 ? `${local}T09:00` : local}:00Z`);
  const first = new Date(guess.getTime() - offsetMin(guess) * 60000);
  return new Date(guess.getTime() - offsetMin(first) * 60000).toISOString();
}
/** ISO → "2026-12-13T10:00" en hora de Madrid (para rellenar un datetime-local). */
export function isoToMadridLocal(iso: string): string {
  const d = new Date(iso);
  return new Date(d.getTime() + offsetMin(d) * 60000).toISOString().slice(0, 16);
}
/** Medianoche de Madrid de hoy + n días, en ISO. */
export function inicioDia(n = 0): string {
  const hoy = isoToMadridLocal(new Date().toISOString()).slice(0, 10);
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return madridToISO(`${d.toISOString().slice(0, 10)}T00:00`)!;
}

export const fechaHora = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });
export const fechaCorta = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ });

/** "hace 3 h", "hace 2 días"… */
export function hace(iso: string, ahora = Date.now()): string {
  const min = Math.round((ahora - new Date(iso).getTime()) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d < 60 ? `hace ${d} días` : `hace ${Math.round(d / 30)} meses`;
}

export const telLocal = (t: string | null) => (t ?? "").replace(/[\s.\-()]/g, "").replace(/^(\+|00)?34(?=\d{9}$)/, "");
export const normTel = (t: string) => {
  const x = telLocal(t);
  return x || null;
};

/** Mensaje claro si falta ejecutar el SQL del CRM. */
export const avisoSQL = (code?: string) =>
  code === "PGRST205" || code === "42P01" || code === "42703"
    ? "Falta activar el CRM: ejecuta el SQL 0006_crm.sql en Supabase."
    : `No se han podido cargar los datos (${code ?? "error"}).`;

/** Hora actual (fuera de los componentes, para que el linter de React no se queje en páginas que se generan en cada visita). */
export const ahoraMs = () => Date.now();
/** ISO de ahora + ms. */
export const desdeAhora = (ms: number) => new Date(Date.now() + ms).toISOString();
