import type { Metadata } from "next";
import { TelaCardapio } from "@/components/painel/cardapio/TelaCardapio";

export const metadata: Metadata = { title: "Cardápio" };

export default function Pagina() {
  return <TelaCardapio />;
}
