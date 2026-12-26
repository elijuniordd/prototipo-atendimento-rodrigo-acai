import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, rota } from "@/server/http";
import { listarProdutos, salvarProduto } from "@/server/cardapio";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json({ produtos: await listarProdutos(contexto.db) });
});

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.produto);
  return NextResponse.json({ id: await salvarProduto(contexto.db, dados) }, { status: 201 });
});
