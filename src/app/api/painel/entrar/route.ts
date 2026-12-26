import { NextResponse } from "next/server";
import { entrarPainel } from "@/server/auth";
import * as esquemas from "@/server/esquemas";
import { corpo, gravarCookiePainel, limitarPorIp, rota } from "@/server/http";
import { limitar } from "@/server/limite";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  await limitarPorIp(contexto, "painel", 8, 900);
  // Teto geral: o IP vem de um cabeçalho que pode ser forjado fora de um proxy confiável.
  await limitar(contexto.db, "painel:geral", 100, 900);
  const { senha } = await corpo(contexto.req, esquemas.senhaEntrar);
  const resposta = NextResponse.json({ ok: true });
  gravarCookiePainel(resposta, await entrarPainel(contexto.db, senha));
  return resposta;
});
