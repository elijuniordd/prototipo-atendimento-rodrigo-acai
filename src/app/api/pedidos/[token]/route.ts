import { NextResponse } from "next/server";
import { enderecoDoSite, rota, sessaoCliente } from "@/server/http";
import { lerPedido } from "@/server/pedidos";

export const dynamic = "force-dynamic";

export const GET = rota<{ token: string }>(async (contexto) => {
  const sessao = await sessaoCliente(contexto);
  return NextResponse.json(
    await lerPedido(contexto.db, contexto.params.token, sessao, enderecoDoSite(contexto.req)),
  );
});
