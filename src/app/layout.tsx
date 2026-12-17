import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { siteUrl } from "@/lib/email";
import "./globals.css";
import "./public.css";
import Asistente from "@/components/Asistente";

// Tipografía del manual de marca (mayo 2020): Montserrat Bold para titulares y Regular para texto.
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Vilafincas · Inmobiliaria en Viladecans y Barcelona",
  description: "Compra y venta de viviendas en Viladecans y el área de Barcelona.",
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: "Vilafincas", locale: "es_ES", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={montserrat.variable}>
      <body>
        {children}
        <Asistente />
      </body>
    </html>
  );
}
