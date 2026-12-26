import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, enderecoDoSite, exigirDono, idDaRota, rota } from "@/server/http";
import { mudarStatus } from "@/server/painel";

export const dynamic = "force-dynamic";

export const PATCH = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const dados = await corpo(contexto.req, esquemas.trocaStatus);
  const id = idDaRota(contexto.params.id);
  return NextResponse.json(await mudarStatus(contexto.db, id, dados, enderecoDoSite(contexto.req)));
});
