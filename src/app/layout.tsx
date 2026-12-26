import "@fontsource/sansita/800.css";
import "@fontsource-variable/albert-sans/wght.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Rodrigo Açaí", template: "%s | Rodrigo Açaí" },
  description: "Peça açaí para entrega ou retirada e acompanhe o seu pedido.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3D1240",
};

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
