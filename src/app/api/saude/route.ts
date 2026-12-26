import { NextResponse } from "next/server";
import { rota } from "@/server/http";
import { lerConfiguracao } from "@/server/loja";

export const dynamic = "force-dynamic";

export const GET = rota(async ({ db }) => {
  await lerConfiguracao(db);
  return NextResponse.json({ ok: true });
});
