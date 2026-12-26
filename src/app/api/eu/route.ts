import { NextResponse } from "next/server";
import { lerEu, renomear } from "@/server/clientes";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirCliente, rota, sessaoCliente } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) =>
  NextResponse.json(await lerEu(contexto.db, await sessaoCliente(contexto))),
);

export const PATCH = rota(async (contexto) => {
  const sessao = await exigirCliente(contexto);
  const { nome } = await corpo(contexto.req, esquemas.eu);
  await renomear(contexto.db, sessao, nome);
  return NextResponse.json(await lerEu(contexto.db, { ...sessao, nome }));
});
