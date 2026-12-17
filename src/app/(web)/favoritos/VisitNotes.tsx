"use client";

import { useState } from "react";
import s from "./Comparison.module.css";

const checks = ["Luz y ruido", "Acceso al edificio", "Ventanas y humedad", "Gastos de comunidad", "Obras previstas"];
type Notes = { marks: string[]; note: string };

function read(key: string): Notes {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    return {
      marks: checks.filter(item => Array.isArray(data?.marks) && data.marks.includes(item)),
      note: typeof data?.note === "string" ? data.note.slice(0, 900) : "",
    };
  } catch {
    return { marks: [], note: "" };
  }
}

// Solo se monta después de leer los favoritos en este dispositivo.
export default function VisitNotes({ id, title, town }: { id: string; title: string; town: string }) {
  const key = "vilafincas:visita:" + id;
  const [values, setValues] = useState(() => read(key));
  const [warning, setWarning] = useState(false);

  function save(next: Notes) {
    setValues(next);
    try {
      if (!next.note && !next.marks.length) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      setWarning(false);
    } catch {
      setWarning(true);
    }
  }

  return (
    <details className={s.visit}>
      <summary>{title} · {town} <span>{values.marks.length} de {checks.length}</span></summary>
      <div className={s.fields}>
        <fieldset>
          <legend>Ya he comprobado</legend>
          {checks.map(item => (
            <label key={item}><input type="checkbox" checked={values.marks.includes(item)}
              onChange={e => save({ ...values, marks: e.target.checked ? [...values.marks, item] : values.marks.filter(x => x !== item) })} /> {item}</label>
          ))}
        </fieldset>
        <div>
          <label>Notas de la visita
            <textarea maxLength={900} rows={5} value={values.note} onChange={e => save({ ...values, note: e.target.value })}
              placeholder="¿Qué te gustó del piso? ¿Qué te queda por preguntar?" />
          </label>
          {warning && <p role="status">Tu navegador ha impedido guardar las notas. Si sales, se perderán los cambios.</p>}
          <button type="button" disabled={!values.marks.length && !values.note} onClick={() => {
            if (window.confirm("¿Borrar las notas y las marcas de esta vivienda?")) save({ marks: [], note: "" });
          }}>Borrar mis notas</button>
        </div>
      </div>
    </details>
  );
}
