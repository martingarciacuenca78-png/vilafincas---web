import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Política de privacidad · Vilafincas",
  description: "Cómo trata Vilafincas los datos personales de quienes nos contactan.",
};

// PENDIENTE: completar razón social, NIF y email de privacidad de la agencia (marcados con [ ]).
export default function Privacidad() {
  return (
    <main className="wrap narrow" style={{ padding: "60px 0 80px" }}>
      <p><Link href="/" className="brand"><Logo /></Link></p>
      <h2>Política de privacidad</h2>

      <h3>Responsable</h3>
      <p>Vilafincas [razón social y NIF], {SITE.direccion ?? "08840 Viladecans"} (Barcelona). Teléfono: {SITE.telefono ?? "[teléfono]"}. Contacto para privacidad: {SITE.email ?? "[email]"}.</p>

      <h3>Qué datos tratamos y para qué</h3>
      <p>
        Los datos que nos das en los formularios y en el asistente virtual (nombre, teléfono, email y datos de la vivienda:
        zona, tipo, metros, plazo de venta y lo que nos cuentes) los usamos solo para contactarte, valorar tu vivienda
        y ayudarte en su venta o compra. Si nos pides avisos de pisos, usamos tu búsqueda para enseñarte y enviarte
        viviendas que encajen: los emails solo empiezan cuando los activas desde tu correo y puedes pararlos en cualquier
        momento desde tu página de selección. Si reservas una cita, te escribimos para confirmarla, recordártela y pedirte
        opinión después de la visita.
      </p>

      <h3>Base legal</h3>
      <p>Tu consentimiento, que das al marcar la casilla antes de enviar. Puedes retirarlo cuando quieras.</p>

      <h3>Asistente virtual con inteligencia artificial</h3>
      <p>
        El chat de esta web lo responde una inteligencia artificial (Claude, de Anthropic), no una persona. Para
        generar las respuestas, el texto de la conversación se envía a Anthropic, que actúa como proveedor de
        Vilafincas. Tus datos de contacto solo se guardan en nuestra base de datos si aceptas el aviso de privacidad
        que aparece en el chat. No escribas datos sensibles (salud, DNI, cuentas bancarias…).
      </p>

      <h3>Con quién se comparten</h3>
      <p>
        No vendemos ni cedemos tus datos. Los tratan, por cuenta de Vilafincas y con las garantías del RGPD, nuestros
        proveedores técnicos: alojamiento web (Vercel), base de datos (Supabase), envío de avisos por email (Resend) y
        el asistente de IA (Anthropic). Algunos pueden estar fuera de la UE; en ese caso se usan las cláusulas
        contractuales tipo aprobadas por la Comisión Europea u otras garantías adecuadas.
      </p>

      <h3>Cuánto tiempo los guardamos</h3>
      <p>Mientras dure la gestión de tu consulta o encargo y, después, el tiempo que exija la ley. Si no hay relación, los borramos como máximo en 2 años.</p>

      <h3>Tus derechos</h3>
      <p>
        Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad de tus datos escribiendo a
        {SITE.email ?? "[email]"} o llamando al {SITE.telefono ?? "[teléfono]"}. Si crees que no los hemos tratado bien, puedes reclamar ante la Agencia Española de Protección de
        Datos (aepd.es).
      </p>
    </main>
  );
}
