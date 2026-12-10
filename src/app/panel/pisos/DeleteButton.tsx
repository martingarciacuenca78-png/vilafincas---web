"use client";

export default function DeleteButton() {
  return (
    <button className="panel-link danger" onClick={(e) => { if (!confirm("¿Borrar este piso y todas sus fotos? No se puede deshacer.")) e.preventDefault(); }}>
      Borrar este piso
    </button>
  );
}
