"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Botón flotante hacia el valorador online (se oculta en el propio valorador). */
export default function FloatingSell() {
  if (usePathname().startsWith("/valorar")) return null;
  return <Link href="/valorar" className="floatsell">¿Vendes? <b>Calcula su valor</b></Link>;
}
