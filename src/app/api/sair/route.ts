import { NextResponse } from "next/server";
import { COOKIE_CLIENTE, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = rota(async () => {
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.delete(COOKIE_CLIENTE);
  return resposta;
});
