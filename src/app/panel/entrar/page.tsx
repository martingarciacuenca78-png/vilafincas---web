import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Panel · VILAFINCAS", robots: { index: false, follow: false } };

export default function Entrar() {
  return (
    <main className="panel-login">
      <div className="panel-card">
        <p className="brand">VILA<span>FINCAS</span></p>
        <h1>Panel de contactos</h1>
        <LoginForm />
      </div>
    </main>
  );
}
