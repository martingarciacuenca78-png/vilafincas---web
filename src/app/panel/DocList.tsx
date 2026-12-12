import { borrarDocumento } from "./extras-actions";
import { TIPOS_DOC, type Documento } from "@/lib/extras";
import { fechaHora } from "@/lib/crm";

const kb = (n: number | null) => (n == null ? "" : n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function DocList({ docs }: { docs: Documento[] }) {
  if (docs.length === 0) return <p className="panel-empty">Ningún documento todavía.</p>;
  return (
    <ul className="crm-mini">
      {docs.map((d) => (
        <li key={d.id} className="crm-rel">
          <a href={`/panel/documentos/${d.id}`} target="_blank" rel="noreferrer">📄 {d.nombre}</a>
          <span>{TIPOS_DOC[d.tipo] ?? d.tipo} · {kb(d.tamano)} · {fechaHora.format(new Date(d.created_at))}{d.subido_por ? ` · ${d.subido_por}` : ""}</span>
          <form action={borrarDocumento}><input type="hidden" name="id" value={d.id} /><button className="panel-link danger" aria-label="Borrar documento">✕</button></form>
        </li>
      ))}
    </ul>
  );
}
