import { NextResponse } from "next/server";
import { consultarCupom } from "@/server/cupons";
import * as esquemas from "@/server/esquemas";
import { corpo, limitarPorIp, rota } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  await limitarPorIp(contexto, "cupom", 20, 600);
  const { codigo, subtotal } = await corpo(contexto.req, esquemas.cupomConsulta);
  return NextResponse.json(await consultarCupom(contexto.db, codigo, subtotal));
});
