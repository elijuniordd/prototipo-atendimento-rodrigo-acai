import { NextResponse } from "next/server";
import { excluirProduto, marcarDisponibilidade, salvarProduto } from "@/server/cardapio";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, idDaRota, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const PUT = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.produto);
  return NextResponse.json({ id: await salvarProduto(contexto.db, dados, idDaRota(contexto.params.id)) });
});

export const PATCH = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const { disponivel } = await corpo(contexto.req, esquemas.disponibilidade);
  await marcarDisponibilidade(contexto.db, "produto", idDaRota(contexto.params.id), disponivel);
  return NextResponse.json({ ok: true });
});

export const DELETE = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json(await excluirProduto(contexto.db, idDaRota(contexto.params.id)));
});
