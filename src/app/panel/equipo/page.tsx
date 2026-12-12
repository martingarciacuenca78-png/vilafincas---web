import type { Metadata } from "next";
import { requireSession, supabaseAdmin } from "@/lib/admin";
import { avisoSQL, type Usuario } from "@/lib/crm";
import PanelNav from "../PanelNav";
import { EditarUsuarioForm, MiPasswordForm, NuevoUsuarioForm } from "../crm-ui";

export const metadata: Metadata = { title: "Equipo · Panel VILAFINCAS", robots: { index: false, follow: false } };
export const instant = false;

export default async function Equipo() {
  const ses = await requireSession();
  const { data, error } = await supabaseAdmin().from("usuarios").select("id,nombre,email,rol,activo").order("nombre");
  const usuarios = (data ?? []) as Usuario[];
  return (
    <main className="panel">
      <PanelNav active="/panel/equipo" />
      <h1>Equipo</h1>
      <p><a href="/panel/plantillas" className="panel-link">✉️ Plantillas de mensajes (WhatsApp y email) →</a></p>
      {error && <p className="panel-error">{avisoSQL(error.code)}</p>}

      {ses.rol === "admin" ? (
        <>
          <p className="pf-help">Cada persona entra en <b>/panel</b> con su email y su contraseña. La contraseña general sigue sirviendo para entrar como administrador (dejando el email vacío).</p>
          <ul className="crm-users">
            {usuarios.map((u) => (
              <li key={u.id} className={u.activo ? "" : "off"}>
                <div><b>{u.nombre}</b> <span className="pl-meta">{u.email} · {u.rol === "admin" ? "Administrador" : "Agente"}{u.activo ? "" : " · sin acceso"}</span></div>
                <EditarUsuarioForm u={u} />
              </li>
            ))}
          </ul>
          {!error && usuarios.length === 0 && <p className="panel-empty">Aún no hay nadie. Añade a cada persona del equipo:</p>}
          <h2 className="pf-h">Añadir persona</h2>
          <NuevoUsuarioForm />
        </>
      ) : (
        <ul className="crm-users">{usuarios.filter((u) => u.activo).map((u) => <li key={u.id}><b>{u.nombre}</b> <span className="pl-meta">{u.email}</span></li>)}</ul>
      )}

      {ses.usuarioId && (<><h2 className="pf-h">Mi contraseña</h2><MiPasswordForm /></>)}
    </main>
  );
}
