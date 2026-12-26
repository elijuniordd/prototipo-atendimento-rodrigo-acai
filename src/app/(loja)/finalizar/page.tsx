import type { Metadata } from "next";
import { FinalizarTela } from "@/components/loja/Finalizar";
import { lerLojaNoServidor } from "@/components/loja/servidor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Finalizar pedido", robots: { index: false } };

export default async function PaginaFinalizar() {
  return <FinalizarTela inicial={await lerLojaNoServidor()} />;
}
