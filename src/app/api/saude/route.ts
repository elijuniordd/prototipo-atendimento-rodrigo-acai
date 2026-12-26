import { NextResponse, type NextRequest } from "next/server";
import { rota } from "@/server/http";
import { lerConfiguracao } from "@/server/loja";

export const dynamic = "force-dynamic";

const conferirBanco = rota(async ({ db }) => {
  await lerConfiguracao(db);
  return NextResponse.json({ ok: true });
});

/**
 * Sem parâmetro, só diz que o processo responde: é o que a hospedagem consulta sem parar, e não deve
 * manter o banco acordado nem reiniciar o site quando só o banco falha. `?banco=1` confere o banco.
 */
export function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("banco") === "1") return conferirBanco(req, { params: Promise.resolve({}) });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
