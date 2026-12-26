import { NextResponse } from "next/server";
import { assinarSessaoCliente, hashAparelho, novoToken } from "@/server/auth";
import { entrar, listarEnderecos } from "@/server/clientes";
import * as esquemas from "@/server/esquemas";
import { COOKIE_APARELHO, corpo, gravarCookiesCliente, limitarPorIp, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  const { req, db } = contexto;
  await limitarPorIp(contexto, "entrar", 20, 600);
  const dados = await corpo(req, esquemas.entrar);
  const cookie = req.cookies.get(COOKIE_APARELHO)?.value;
  const aparelho = cookie && /^[\w-]{20,100}$/.test(cookie) ? cookie : novoToken(32);
  const aparelhoId = await entrar(db, { ...dados, hash: hashAparelho(aparelho) });
  const resposta = NextResponse.json({
    cliente: { nome: dados.nome, telefone: dados.telefone },
    enderecos: await listarEnderecos(db, aparelhoId),
  });
  gravarCookiesCliente(resposta, aparelho, assinarSessaoCliente(aparelhoId));
  return resposta;
});
