import type { Metadata } from "next";
import { darDeBaja } from "./actions";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Darse de baja · Vilafincas", robots: { index: false, follow: false } };
export const instant = false;

// Pide confirmar con un botón: así los antivirus que abren enlaces no dan de baja a nadie sin querer.
export default async function Baja({ searchParams }: PageProps<"/baja">) {
  const sp = await searchParams;
  const t = typeof sp.t === "string" ? sp.t : "";
  const estado = typeof sp.estado === "string" ? sp.estado : "";
  return (
    <main className="panel-login">
      <div className="panel-card">
        <p className="brand"><Logo /></p>
        {estado === "ok" ? (
          <>
            <h1>Listo</h1>
            <p>No te enviaremos más emails de seguimiento. Si algún día quieres valorar tu vivienda, aquí estaremos.</p>
          </>
        ) : (
          <>
            <h1>Dejar de recibir emails</h1>
            {estado === "error" && <p>No hemos podido procesarlo. Inténtalo de nuevo o responde a cualquier email nuestro y lo hacemos a mano.</p>}
            <form action={darDeBaja}>
              <input type="hidden" name="t" value={t} />
              <button className="btn" type="submit">Darme de baja</button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
