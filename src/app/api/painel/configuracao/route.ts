import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, rota } from "@/server/http";
import { lerConfiguracao, salvarConfiguracao } from "@/server/loja";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json(await lerConfiguracao(contexto.db));
});

export const PUT = rota(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.configuracao);
  return NextResponse.json(await salvarConfiguracao(contexto.db, dados));
});
