"use client";

import { useEffect } from "react";

/** Avisa al CRM de que el propietario ha abierto su dossier (los robots de vista previa no ejecutan esto). */
export default function DossierVisto({ token }: { token: string }) {
  useEffect(() => {
    const k = `vf-dossier-${token}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
    fetch("/api/dossier-visto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }), keepalive: true }).catch(() => {});
  }, [token]);
  return null;
}
