import { and, eq, lt, sql } from "drizzle-orm";
import type { Banco } from "./db";
import { tentativas } from "./db/esquema";
import { ErroNegocio } from "./erros";

/** Conta uma tentativa em janela fixa (no banco, para valer entre várias instâncias) e barra o excesso. */
export async function limitar(
  db: Banco,
  chave: string,
  maximo: number,
  janelaSegundos: number,
  agora = new Date(),
): Promise<void> {
  const janela = Math.floor(agora.getTime() / 1000 / janelaSegundos);
  const [linha] = await db
    .insert(tentativas)
    .values({ chave, janela })
    .onConflictDoUpdate({
      target: [tentativas.chave, tentativas.janela],
      set: { contagem: sql`${tentativas.contagem} + 1` },
    })
    .returning({ contagem: tentativas.contagem });
  if (linha.contagem === 1) {
    await db.delete(tentativas).where(and(eq(tentativas.chave, chave), lt(tentativas.janela, janela)));
  }
  if (linha.contagem > maximo) {
    throw new ErroNegocio(429, "muitas_tentativas", "Muitas tentativas. Espere alguns minutos e tente de novo.");
  }
}
