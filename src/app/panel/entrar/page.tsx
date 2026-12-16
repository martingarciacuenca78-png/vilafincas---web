import type { Metadata } from "next";
import LoginForm from "./LoginForm";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Panel · Vilafincas", robots: { index: false, follow: false } };

export default function Entrar() {
  return (
    <main className="panel-login">
      <div className="panel-card">
        <p className="brand"><Logo /></p>
        <h1>CRM del equipo</h1>
        <LoginForm />
      </div>
    </main>
  );
}
