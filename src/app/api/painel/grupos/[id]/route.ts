import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, idDaRota, rota } from "@/server/http";
import { salvarGrupo, excluirGrupo } from "@/server/cardapio";

export const dynamic = "force-dynamic";

export const PUT = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.grupo);
  return NextResponse.json({ id: await salvarGrupo(contexto.db, dados, idDaRota(contexto.params.id)) });
});

export const DELETE = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  await excluirGrupo(contexto.db, idDaRota(contexto.params.id));
  return NextResponse.json({ ok: true });
});
