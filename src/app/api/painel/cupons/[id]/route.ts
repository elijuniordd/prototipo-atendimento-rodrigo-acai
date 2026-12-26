import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, idDaRota, rota } from "@/server/http";
import { salvarCupom, excluirCupom } from "@/server/painel";

export const dynamic = "force-dynamic";

export const PUT = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.cupom);
  return NextResponse.json({ id: await salvarCupom(contexto.db, dados, idDaRota(contexto.params.id)) });
});

export const DELETE = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  await excluirCupom(contexto.db, idDaRota(contexto.params.id));
  return NextResponse.json({ ok: true });
});
