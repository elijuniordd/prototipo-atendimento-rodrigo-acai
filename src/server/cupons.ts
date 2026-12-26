import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { formatarDinheiro } from "@/lib/dinheiro";
import { calcularDesconto } from "@/lib/preco";
import type { CupomAplicado } from "@/lib/tipos";
import type { Banco } from "./db";
import { cupons } from "./db/esquema";
import { invalido } from "./erros";

const erroCupom = (mensagem: string) => invalido("cupom_invalido", mensagem, { cupom: mensagem });

export const normalizarCodigo = (codigo: string) => codigo.trim().toUpperCase();

export async function avaliarCupom(db: Banco, codigo: string, subtotal: number, agora = new Date()) {
  const [cupom] = await db.select().from(cupons).where(eq(cupons.codigo, normalizarCodigo(codigo)));
  if (!cupom?.ativo) throw erroCupom("Cupom não encontrado.");
  if (cupom.validade && cupom.validade <= agora) throw erroCupom("Este cupom venceu.");
  if (cupom.limiteUsos !== null && cupom.usos >= cupom.limiteUsos) throw erroCupom("Este cupom já esgotou.");
  if (subtotal < cupom.minimo) {
    throw erroCupom(`Cupom válido para itens a partir de ${formatarDinheiro(cupom.minimo)}.`);
  }
  return { cupom, desconto: calcularDesconto(cupom, subtotal) };
}

export async function consultarCupom(db: Banco, codigo: string, subtotal: number): Promise<CupomAplicado> {
  const { cupom, desconto } = await avaliarCupom(db, codigo, subtotal);
  const valor = cupom.tipo === "percentual" ? `${cupom.valor}%` : formatarDinheiro(cupom.valor);
  return { codigo: cupom.codigo, desconto, descricao: `${valor} de desconto` };
}

/** Soma um uso numa única instrução condicional: pedidos simultâneos não passam do limite. */
export async function consumirCupom(db: Banco, id: number, agora: Date): Promise<void> {
  const [linha] = await db
    .update(cupons)
    .set({ usos: sql`${cupons.usos} + 1` })
    .where(
      and(
        eq(cupons.id, id),
        eq(cupons.ativo, true),
        or(isNull(cupons.validade), gt(cupons.validade, agora)),
        or(isNull(cupons.limiteUsos), lt(cupons.usos, cupons.limiteUsos)),
      ),
    )
    .returning({ id: cupons.id });
  if (!linha) throw erroCupom("Este cupom já esgotou.");
}

export async function devolverCupom(db: Banco, id: number): Promise<void> {
  await db
    .update(cupons)
    .set({ usos: sql`greatest(${cupons.usos} - 1, 0)` })
    .where(eq(cupons.id, id));
}
