import { NextResponse } from "next/server";
import { excluirEndereco } from "@/server/clientes";
import { exigirCliente, idDaRota, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const DELETE = rota<{ id: string }>(async (contexto) => {
  const sessao = await exigirCliente(contexto);
  await excluirEndereco(contexto.db, sessao.aparelhoId, idDaRota(contexto.params.id));
  return NextResponse.json({ ok: true });
});
