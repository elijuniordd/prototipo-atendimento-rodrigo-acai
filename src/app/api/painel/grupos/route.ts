import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, rota } from "@/server/http";
import { listarGrupos, salvarGrupo } from "@/server/cardapio";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  return NextResponse.json({ grupos: await listarGrupos(contexto.db) });
});

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.grupo);
  return NextResponse.json({ id: await salvarGrupo(contexto.db, dados) }, { status: 201 });
});
