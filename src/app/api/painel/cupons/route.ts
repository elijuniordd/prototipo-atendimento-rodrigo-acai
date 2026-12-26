import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, rota } from "@/server/http";
import { listarCupons, salvarCupom } from "@/server/painel";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json({ cupons: await listarCupons(contexto.db) });
});

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.cupom);
  return NextResponse.json({ id: await salvarCupom(contexto.db, dados) }, { status: 201 });
});
