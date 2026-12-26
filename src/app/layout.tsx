import "@fontsource/sansita/800.css";
import "@fontsource-variable/albert-sans/wght.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { enderecoPublico } from "@/server/endereco";

const descricao = "Peça açaí para entrega ou retirada e acompanhe o seu pedido.";

// Resolvido a cada requisição: a mesma imagem Docker serve qualquer domínio.
export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(enderecoPublico(await headers())),
    title: { default: "Rodrigo Açaí", template: "%s | Rodrigo Açaí" },
    description: descricao,
    applicationName: "Rodrigo Açaí",
    appleWebApp: { title: "Rodrigo Açaí", capable: true, statusBarStyle: "default" },
    formatDetection: { telephone: false },
    openGraph: { type: "website", locale: "pt_BR", siteName: "Rodrigo Açaí", title: "Rodrigo Açaí", description: descricao },
  };
}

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
