import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, rota } from "@/server/http";
import { listarBairros, salvarBairro } from "@/server/painel";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json({ bairros: await listarBairros(contexto.db) });
});

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.bairro);
  return NextResponse.json({ id: await salvarBairro(contexto.db, dados) }, { status: 201 });
});
