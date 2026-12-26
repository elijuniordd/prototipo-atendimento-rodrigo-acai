import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, rota } from "@/server/http";
import { listarCategorias, salvarCategoria } from "@/server/cardapio";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json({ categorias: await listarCategorias(contexto.db) });
});

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.categoria);
  return NextResponse.json({ id: await salvarCategoria(contexto.db, dados) }, { status: 201 });
});
