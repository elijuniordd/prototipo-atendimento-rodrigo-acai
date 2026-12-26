import { NextResponse } from "next/server";
import { marcarDisponibilidade } from "@/server/cardapio";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, idDaRota, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const PATCH = rota<{ id: string }>(async (contexto) => {
  await exigirDono(contexto);
  const { disponivel } = await corpo(contexto.req, esquemas.disponibilidade);
  await marcarDisponibilidade(contexto.db, "opcao", idDaRota(contexto.params.id), disponivel);
  return NextResponse.json({ ok: true });
});
