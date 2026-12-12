import Link from "next/link";
import { borrarTarea, completarTarea, posponerTarea } from "./crm-actions";
import { ahoraMs, fechaCorta, type Tarea } from "@/lib/crm";

/** Lista de tareas con botones para hacerlas, posponerlas o borrarlas. */
export default function TareaList({
  tareas, nombres, contactos, vacio,
}: { tareas: Tarea[]; nombres: Record<string, string>; contactos?: Record<string, string>; vacio?: string }) {
  if (tareas.length === 0) return vacio ? <p className="panel-empty">{vacio}</p> : null;
  const ahora = ahoraMs();
  return (
    <ul className="crm-tareas">
      {tareas.map((t) => {
        const vencida = !t.hecha_at && new Date(t.vence_at).getTime() < ahora;
        return (
          <li key={t.id} className={`${t.hecha_at ? "hecha" : ""} ${vencida ? "vencida" : ""} ${t.prioridad === "alta" ? "alta" : ""}`}>
            <form action={completarTarea}>
              <input type="hidden" name="id" value={t.id} />
              {t.hecha_at && <input type="hidden" name="deshacer" value="1" />}
              <button className="crm-check" aria-label={t.hecha_at ? "Marcar como pendiente" : "Marcar como hecha"}>{t.hecha_at ? "✓" : ""}</button>
            </form>
            <div className="crm-t-body">
              <p className="crm-t-title">{t.prioridad === "alta" && <b className="crm-urg">Urgente</b>} {t.titulo}</p>
              <p className="crm-t-meta">
                <span className={vencida ? "crm-late" : ""}>{vencida ? "Vencida · " : ""}{fechaCorta.format(new Date(t.vence_at))}</span>
                {t.contacto_id && contactos?.[t.contacto_id] && <> · <Link href={`/panel/contactos/${t.contacto_id}`}>{contactos[t.contacto_id]}</Link></>}
                {t.asignado_a && nombres[t.asignado_a] && <> · 👤 {nombres[t.asignado_a]}</>}
              </p>
              {t.detalle && <p className="crm-t-det">{t.detalle}</p>}
            </div>
            {!t.hecha_at && (
              <div className="crm-t-actions">
                <form action={posponerTarea}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="dias" value="1" /><button className="panel-link" title="Posponer 1 día">+1 día</button></form>
                <form action={posponerTarea}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="dias" value="7" /><button className="panel-link" title="Posponer 1 semana">+1 sem</button></form>
                <form action={borrarTarea}><input type="hidden" name="id" value={t.id} /><button className="panel-link danger" aria-label="Borrar tarea">✕</button></form>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
