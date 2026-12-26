import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditorProduto } from "@/components/painel/cardapio/EditorProduto";

export const metadata: Metadata = { title: "Produto" };

export default async function Pagina({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoria?: string }>;
}) {
  const { id } = await params;
  if (id !== "novo" && !/^\d{1,9}$/.test(id)) notFound();
  const { categoria } = await searchParams;
  return <EditorProduto key={id} id={id === "novo" ? null : Number(id)} categoriaInicial={Number(categoria) || null} />;
}
