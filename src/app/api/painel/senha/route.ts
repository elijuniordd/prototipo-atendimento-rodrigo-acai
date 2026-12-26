import { NextResponse } from "next/server";
import { trocarSenha } from "@/server/auth";
import * as esquemas from "@/server/esquemas";
import { corpo, exigirDono, gravarCookiePainel, limitarPorIp, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  await limitarPorIp(contexto, "senha", 8, 900);
  const { senhaAtual, novaSenha } = await corpo(contexto.req, esquemas.senhaTroca);
  const resposta = NextResponse.json({ ok: true });
  gravarCookiePainel(resposta, await trocarSenha(contexto.db, senhaAtual, novaSenha));
  return resposta;
});
