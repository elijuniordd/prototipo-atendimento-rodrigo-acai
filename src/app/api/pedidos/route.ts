import { NextResponse } from "next/server";
import * as esquemas from "@/server/esquemas";
import { corpo, enderecoDoSite, exigirCliente, limitarPorIp, rota } from "@/server/http";
import { criarPedido, listarPedidosDoAparelho } from "@/server/pedidos";

export const dynamic = "force-dynamic";

export const GET = rota(async (contexto) => {
  const sessao = await exigirCliente(contexto);
  return NextResponse.json({ pedidos: await listarPedidosDoAparelho(contexto.db, sessao.aparelhoId) });
});

export const POST = rota(async (contexto) => {
  await limitarPorIp(contexto, "pedidos", 20, 600);
  const sessao = await exigirCliente(contexto);
  const dados = await corpo(contexto.req, esquemas.novoPedido);
  const criado = await criarPedido(contexto.db, sessao, dados, enderecoDoSite(contexto.req));
  return NextResponse.json(criado, { status: 201 });
});
