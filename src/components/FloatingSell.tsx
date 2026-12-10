import Link from "next/link";

/** Botón flotante hacia la valoración gratuita. */
export default function FloatingSell() {
  return <Link href="/vender#valoracion" className="floatsell">¿Vendes? <b>Valoración gratis</b></Link>;
}
