import { and, eq, lt, sql } from "drizzle-orm";
import type { Banco } from "./db";
import { tentativas } from "./db/esquema";
import { ErroNegocio } from "./erros";

const janelaDe = (agora: Date, segundos: number) => Math.floor(agora.getTime() / 1000 / segundos);

/** Conta uma tentativa em janela fixa (no banco, para valer entre várias instâncias) e barra o excesso. */
export async function limitar(
  db: Banco,
  chave: string,
  maximo: number,
  janelaSegundos: number,
  agora = new Date(),
): Promise<void> {
  const janela = janelaDe(agora, janelaSegundos);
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

const SENHA_JANELA = 900;
const SENHA_POR_IP = 8;
const SENHA_GERAL = 100;
// Fora do formato "painel:<ip>", para um cabeçalho forjado não coincidir com a chave geral.
const CHAVE_GERAL = "painel-geral";

/**
 * Login do painel: até 8 erros por endereço de rede e 100 no total a cada 15 minutos.
 * A tentativa é contada antes de conferir a senha, para que tentativas paralelas não furem o limite;
 * o acerto zera a contagem daquele endereço e devolve a vaga do total.
 */
export async function comLimiteDeSenha<T>(
  db: Banco,
  ip: string,
  conferir: () => Promise<T>,
  agora = new Date(),
): Promise<T> {
  const chave = `painel:${ip}`;
  await limitar(db, chave, SENHA_POR_IP, SENHA_JANELA, agora);
  await limitar(db, CHAVE_GERAL, SENHA_GERAL, SENHA_JANELA, agora);
  const resultado = await conferir();
  await db.delete(tentativas).where(eq(tentativas.chave, chave));
  await db
    .update(tentativas)
    .set({ contagem: sql`${tentativas.contagem} - 1` })
    .where(and(eq(tentativas.chave, CHAVE_GERAL), eq(tentativas.janela, janelaDe(agora, SENHA_JANELA))));
  return resultado;
}
