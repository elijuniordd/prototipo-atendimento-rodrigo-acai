import { NextResponse } from "next/server";
import { guardarEndereco, resolverEndereco } from "@/server/clientes";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirCliente, rota } from "@/server/http";
import { lerConfiguracao } from "@/server/loja";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  const sessao = await exigirCliente(contexto);
  const dados = await corpo(contexto.req, esquemas.endereco);
  const { taxaModo } = await lerConfiguracao(contexto.db);
  const endereco = await resolverEndereco(contexto.db, dados, taxaModo === "bairro");
  return NextResponse.json(
    { endereco: await guardarEndereco(contexto.db, sessao.aparelhoId, endereco) },
    { status: 201 },
  );
});
