import type { Metadata } from "next";
import { CarrinhoTela } from "@/components/loja/Carrinho";
import { lerLojaNoServidor } from "@/components/loja/servidor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Carrinho", robots: { index: false } };

export default async function PaginaCarrinho() {
  return <CarrinhoTela inicial={await lerLojaNoServidor()} />;
}
