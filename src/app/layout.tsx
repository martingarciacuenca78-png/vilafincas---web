import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import MetaPixel from "@/components/MetaPixel";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const display = Plus_Jakarta_Sans({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: "VILAFINCAS · Inmobiliaria en Viladecans y Barcelona",
  description: "Compra y venta de viviendas en Viladecans y el área de Barcelona.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${display.variable}`}>
      <body>
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
