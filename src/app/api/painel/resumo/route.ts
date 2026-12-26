import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { consulta, exigirDono, rota } from "@/server/http";
import { resumo } from "@/server/painel";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  await exigirDono(contexto);
  const { de, ate } = consulta(contexto.req, esquemas.filtroPeriodo);
  return NextResponse.json(await resumo(contexto.db, de, ate));
});
