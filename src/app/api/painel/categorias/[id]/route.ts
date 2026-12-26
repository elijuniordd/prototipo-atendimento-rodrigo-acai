import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, idDaRota, rota } from "@/server/http";
import { salvarCategoria, excluirCategoria } from "@/server/cardapio";

export const dynamic = "force-dynamic";

export const PUT = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.categoria);
  return NextResponse.json({ id: await salvarCategoria(contexto.db, dados, idDaRota(contexto.params.id)) });
});

export const DELETE = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  await excluirCategoria(contexto.db, idDaRota(contexto.params.id));
  return NextResponse.json({ ok: true });
});
