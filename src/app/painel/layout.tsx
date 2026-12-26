import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Painel", template: "%s | Painel Rodrigo Açaí" },
  robots: { index: false, follow: false },
};

export default function LayoutPainel({ children }: { children: ReactNode }) {
  return children;
}
