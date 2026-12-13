import type { Metadata } from "next";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { avisoSQL } from "@/lib/crm";
import type { Plantilla } from "@/lib/extras";
import PanelNav from "../PanelNav";
import { PlantillaForm } from "../extras-ui";
import { borrarPlantilla } from "../extras-actions";

export const metadata: Metadata = { title: "Plantillas · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

export default async function Plantillas() {
  await requireSession();
  const { data, error } = await supabaseAdmin().from("plantillas").select("*").order("orden").order("nombre");
  const ps = (data ?? []) as Plantilla[];
  return (
    <main className="panel">
      <PanelNav active="/panel/plantillas" />
      <h1>Plantillas de mensajes</h1>
      <p className="pf-help">Se usan desde la ficha de cada contacto («Enviar mensaje»). Los huecos {"{nombre}"}, {"{piso}"}, {"{precio}"}, {"{enlace}"}, {"{agente}"} y {"{fecha}"} se rellenan solos.</p>
      {error && <p className="panel-error">{avisoSQL(error.code)} (0009_plantillas_docs_operaciones.sql)</p>}
      {ps.map((p) => (
        <details key={p.id} className="crm-box crm-det">
          <summary><h2 className="pf-h">{p.canal === "email" ? "✉️" : "💬"} {p.nombre}</h2></summary>
          <PlantillaForm p={p} />
          <form action={borrarPlantilla} className="pf-delete"><input type="hidden" name="id" value={p.id} /><button className="panel-link danger">Borrar plantilla</button></form>
        </details>
      ))}
      <h2 className="pf-h">Nueva plantilla</h2>
      <PlantillaForm />
    </main>
  );
}
