"use client";

import { useActionState, useEffect, useState } from "react";
import { login } from "../actions";

export default function LoginForm() {
  const [result, action, pending] = useActionState(login, null);
  const [email, setEmail] = useState(""); // se mantiene si la contraseña falla
  const ok = result === "ok";
  // Navegación completa: evita que el router muestre la versión anterior (sin sesión) del panel.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa a propósito
  useEffect(() => { if (ok) window.location.assign("/panel/hoy"); }, [ok]);
  const error = ok ? null : result;
  return (
    <form action={action}>
      <label htmlFor="email">Email <small>(déjalo vacío si usas la contraseña general)</small></label>
      <input id="email" name="email" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="password">Contraseña</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required />
      {error && <p className="panel-error" role="alert">{error}</p>}
      <button className="btn" disabled={pending || ok}>{pending || ok ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
