import type { Metadata } from "next";
import { EntrarTela } from "@/components/loja/Conta";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default function PaginaEntrar() {
  return <EntrarTela />;
}
