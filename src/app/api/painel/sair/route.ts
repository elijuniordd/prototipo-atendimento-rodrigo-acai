import { NextResponse } from "next/server";
import { COOKIE_PAINEL, exigirDono, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.delete(COOKIE_PAINEL);
  return resposta;
});
