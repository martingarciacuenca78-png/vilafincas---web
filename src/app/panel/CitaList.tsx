import Link from "next/link";
import { borrarCita, estadoCita, moverCita } from "./crm-actions";
import { ESTADOS_CITA, TIPOS_CITA, diaMadrid, googleCalUrl, horaMadrid, isoToMadridLocal, type Cita } from "@/lib/crm";

/** Citas con botones: hecha (con comentario), no vino, cancelar, mover de día, añadir a Google Calendar. */
export default function CitaList({
  citas, nombres, contactos, pisos, conDia = true, vacio,
}: {
  citas: Cita[]; nombres: Record<string, string>; contactos?: Record<string, string>; pisos?: Record<string, string>;
  conDia?: boolean; vacio?: string;
}) {
  if (citas.length === 0) return vacio ? <p className="panel-empty">{vacio}</p> : null;
  return (
    <ul className="crm-citas">
      {citas.map((c) => (
        <li key={c.id} className={`cita-${c.tipo} est-${c.estado}`}>
          <div className="crm-cita-hora">
            {conDia && <span>{diaMadrid.format(new Date(c.inicio_at))}</span>}
            <b>{horaMadrid.format(new Date(c.inicio_at))}</b>
          </div>
          <div className="crm-t-body">
            <p className="crm-t-title">{TIPOS_CITA[c.tipo].icon} {c.titulo} {c.estado !== "pendiente" && <span className="crm-res">{ESTADOS_CITA[c.estado]}</span>}</p>
            <p className="crm-t-meta">
              {c.contacto_id && contactos?.[c.contacto_id] && <><Link href={`/panel/contactos/${c.contacto_id}`}>{contactos[c.contacto_id]}</Link> · </>}
              {c.piso_id && pisos?.[c.piso_id] && <>🏠 <Link href={`/panel/pisos/${c.piso_id}`}>{pisos[c.piso_id]}</Link> · </>}
              {c.lugar && <>📍 {c.lugar} · </>}
              {c.usuario_id && nombres[c.usuario_id] ? `👤 ${nombres[c.usuario_id]}` : "sin asignar"}
            </p>
            {c.notas && <p className="crm-t-det">{c.notas}</p>}
            {c.estado === "pendiente" && (
              <div className="crm-cita-actions">
                <form action={estadoCita} className="crm-cita-done">
                  <input type="hidden" name="id" value={c.id} /><input type="hidden" name="estado" value="hecha" />
                  <input name="comentario" placeholder="¿Cómo fue? (opcional)" maxLength={2000} aria-label="Comentario" />
                  <button className="btn">✓ Hecha</button>
                </form>
                <form action={estadoCita}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="estado" value="no_show" /><button className="panel-link">No vino</button></form>
                <form action={estadoCita}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="estado" value="cancelada" /><button className="panel-link">Cancelar</button></form>
                <a className="panel-link" href={googleCalUrl(c)} target="_blank" rel="noreferrer">+ Google Calendar</a>
                <details className="crm-mover">
                  <summary className="panel-link">Cambiar día</summary>
                  <form action={moverCita}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="datetime-local" name="inicio" defaultValue={isoToMadridLocal(c.inicio_at)} required aria-label="Nueva fecha" />
                    <button className="btn">Mover</button>
                  </form>
                </details>
              </div>
            )}
          </div>
          <form action={borrarCita}><input type="hidden" name="id" value={c.id} /><button className="panel-link danger" aria-label="Borrar cita">✕</button></form>
        </li>
      ))}
    </ul>
  );
}
