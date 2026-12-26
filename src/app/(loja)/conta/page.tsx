import type { Metadata } from "next";
import { ContaTela } from "@/components/loja/Conta";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

export default function PaginaConta() {
  return <ContaTela />;
}
