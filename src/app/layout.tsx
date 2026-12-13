import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { siteUrl } from "@/lib/email";
import "./globals.css";
import Asistente from "@/components/Asistente";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const display = Plus_Jakarta_Sans({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: "VILAFINCAS · Inmobiliaria en Viladecans y Barcelona",
  description: "Compra y venta de viviendas en Viladecans y el área de Barcelona.",
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: "VILAFINCAS", locale: "es_ES", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${display.variable}`}>
      <body>
        {children}
        <Asistente />
      </body>
    </html>
  );
}
