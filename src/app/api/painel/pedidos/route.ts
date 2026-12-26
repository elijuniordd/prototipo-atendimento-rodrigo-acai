import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { consulta, enderecoDoSite, exigirDono, rota } from "@/server/http";
import { pedidosDoDia } from "@/server/painel";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  const { dia } = consulta(contexto.req, esquemas.filtroDia);
  return NextResponse.json(await pedidosDoDia(contexto.db, dia, enderecoDoSite(contexto.req)));
});
