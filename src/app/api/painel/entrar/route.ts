import { NextResponse } from "next/server";
import { entrarPainel } from "@/server/auth";
import * as esquemas from "@/server/esquemas";
import { corpo, gravarCookiePainel, ipDaRequisicao, rota } from "@/server/http";
import { comLimiteDeSenha } from "@/server/limite";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  const { senha } = await corpo(contexto.req, esquemas.senhaEntrar);
  const sessao = await comLimiteDeSenha(contexto.db, ipDaRequisicao(contexto.req), () => entrarPainel(contexto.db, senha));
  const resposta = NextResponse.json({ ok: true });
  gravarCookiePainel(resposta, sessao);
  return resposta;
});
