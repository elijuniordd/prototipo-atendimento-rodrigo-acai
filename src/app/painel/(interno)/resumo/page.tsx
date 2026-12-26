import type { Metadata } from "next";
import { TelaResumo } from "@/components/painel/Resumo";

export const metadata: Metadata = { title: "Resumo" };

export default function Pagina() {
  return <TelaResumo />;
}
