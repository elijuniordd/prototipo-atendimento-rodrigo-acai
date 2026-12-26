import { and, asc, desc, eq, gte, lt, ne, notInArray, or } from "drizzle-orm";
import { diaLocal, instanteLocal, somarDias } from "@/lib/horario";
import { podeTrocar } from "@/lib/status";
import type {
  BairroPainel,
  CupomPainel,
  DadosBairro,
  DadosCupom,
  Evento,
  PedidoPainel,
  PedidosDoDia,
  Resumo,
  StatusPedido,
} from "@/lib/tipos";
import { linkWhatsApp, mensagemStatus } from "@/lib/whatsapp";
import { normalizarCodigo, devolverCupom } from "./cupons";
import type { Banco } from "./db";
import * as t from "./db/esquema";
import { conflito, invalido, naoEncontrado } from "./erros";
import { lerConfiguracao } from "./loja";
import { detalhado, lerEventos, linkPedido, type LinhaPedido } from "./pedidos";

function paraPainel(p: LinhaPedido, eventos: Evento[], loja: string, siteUrl: string): PedidoPainel {
  return {
    ...detalhado(p, eventos),
    id: p.id,
    telefone: p.telefone,
    endereco: p.endereco,
    waUrl: linkWhatsApp(
      p.telefone,
      mensagemStatus({
        status: p.status,
        numero: p.numero,
        nome: p.nome,
        loja,
        motivo: p.motivoCancelamento,
        link: linkPedido(siteUrl, p.token),
      }),
    ),
  };
}

const intervalo = (de: string, ate: string, fuso: string) =>
  and(
    gte(t.pedidos.criadoEm, instanteLocal(de, 0, fuso)),
    lt(t.pedidos.criadoEm, instanteLocal(somarDias(ate, 1), 0, fuso)),
  );

/** Pedidos de um dia; no dia atual entram também os anteriores ainda em aberto (viraram a meia-noite). */
export async function pedidosDoDia(
  db: Banco,
  dia: string | undefined,
  siteUrl: string,
  agora = new Date(),
): Promise<PedidosDoDia> {
  const config = await lerConfiguracao(db);
  const hoje = diaLocal(agora, config.fuso);
  const alvo = dia ?? hoje;
  const doDia = intervalo(alvo, alvo, config.fuso);
  const linhas = await db
    .select()
    .from(t.pedidos)
    .where(alvo === hoje ? or(doDia, notInArray(t.pedidos.status, ["entregue", "cancelado"])) : doDia)
    .orderBy(desc(t.pedidos.criadoEm), desc(t.pedidos.id));
  const eventos = await lerEventos(
    db,
    linhas.map((p) => p.id),
  );
  return { dia: alvo, pedidos: linhas.map((p) => paraPainel(p, eventos.get(p.id) ?? [], config.nome, siteUrl)) };
}

export async function mudarStatus(
  db: Banco,
  id: number,
  dados: { statusAtual: StatusPedido; status: StatusPedido; motivo?: string },
  siteUrl: string,
  agora = new Date(),
): Promise<PedidoPainel> {
  const { statusAtual, status, motivo } = dados;
  if (status === "cancelado" && !motivo) {
    throw invalido("motivo_obrigatorio", "Informe o motivo do cancelamento.", { motivo: "Obrigatório." });
  }
  const mudou = () => conflito("status_mudou", "Este pedido já foi atualizado em outro aparelho.");
  const linha = await db.transaction(async (tx) => {
    const [atual] = await tx.select().from(t.pedidos).where(eq(t.pedidos.id, id));
    if (!atual) throw naoEncontrado("Pedido não encontrado.");
    if (atual.status !== statusAtual) throw mudou();
    if (!podeTrocar(atual.tipo, statusAtual, status)) {
      throw invalido("status_invalido", "Essa troca de status não é permitida.");
    }
    const [nova] = await tx
      .update(t.pedidos)
      .set({ status, motivoCancelamento: status === "cancelado" ? motivo : null, atualizadoEm: agora })
      .where(and(eq(t.pedidos.id, id), eq(t.pedidos.status, statusAtual)))
      .returning();
    if (!nova) throw mudou();
    await tx.insert(t.pedidoEventos).values({ pedidoId: id, status, em: agora });
    if (status === "cancelado" && nova.cupomId) await devolverCupom(tx, nova.cupomId);
    return nova;
  });
  const config = await lerConfiguracao(db);
  const eventos = (await lerEventos(db, [id])).get(id) ?? [];
  return paraPainel(linha, eventos, config.nome, siteUrl);
}

export async function resumo(db: Banco, de: string | undefined, ate: string | undefined, agora = new Date()) {
  const { fuso } = await lerConfiguracao(db);
  const fim = ate ?? diaLocal(agora, fuso);
  const inicio = de ?? somarDias(fim, -6);
  if (inicio > fim || somarDias(inicio, 366) < fim) {
    throw invalido("periodo_invalido", "Escolha um período de até um ano.");
  }
  const linhas = await db
    .select()
    .from(t.pedidos)
    .where(and(intervalo(inicio, fim, fuso), ne(t.pedidos.status, "cancelado")));

  const dias = new Map<string, Resumo["porDia"][number]>();
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) dias.set(dia, { dia, pedidos: 0, total: 0 });
  const itens = new Map<string, Resumo["itens"][number]>();
  const pagamentos = new Map<string, Resumo["porPagamento"][number]>();
  let faturamento = 0;

  for (const p of linhas) {
    faturamento += p.total;
    const dia = dias.get(diaLocal(p.criadoEm, fuso));
    if (dia) {
      dia.pedidos += 1;
      dia.total += p.total;
    }
    const pagamento = pagamentos.get(p.pagamento) ?? { pagamento: p.pagamento, pedidos: 0, total: 0 };
    pagamentos.set(p.pagamento, { ...pagamento, pedidos: pagamento.pedidos + 1, total: pagamento.total + p.total });
    for (const i of p.itens) {
      const nome = `${i.nome} (${i.tamanho})`;
      const item = itens.get(nome) ?? { nome, quantidade: 0, total: 0 };
      itens.set(nome, { nome, quantidade: item.quantidade + i.quantidade, total: item.total + i.total });
    }
  }

  return {
    de: inicio,
    ate: fim,
    faturamento,
    pedidos: linhas.length,
    ticketMedio: linhas.length ? Math.round(faturamento / linhas.length) : 0,
    porDia: [...dias.values()],
    itens: [...itens.values()].sort((a, b) => b.quantidade - a.quantidade || b.total - a.total).slice(0, 10),
    porPagamento: [...pagamentos.values()].sort((a, b) => b.total - a.total),
  } satisfies Resumo;
}

export async function listarBairros(db: Banco): Promise<BairroPainel[]> {
  return db.select().from(t.bairros).orderBy(asc(t.bairros.nome));
}

export async function salvarBairro(db: Banco, dados: DadosBairro, id?: number): Promise<number> {
  const [linha] = id
    ? await db.update(t.bairros).set(dados).where(eq(t.bairros.id, id)).returning({ id: t.bairros.id })
    : await db.insert(t.bairros).values(dados).returning({ id: t.bairros.id });
  if (!linha) throw naoEncontrado("Bairro não encontrado.");
  return linha.id;
}

export async function excluirBairro(db: Banco, id: number): Promise<void> {
  const [linha] = await db.delete(t.bairros).where(eq(t.bairros.id, id)).returning({ id: t.bairros.id });
  if (!linha) throw naoEncontrado("Bairro não encontrado.");
}

export async function listarCupons(db: Banco): Promise<CupomPainel[]> {
  const { fuso } = await lerConfiguracao(db);
  const linhas = await db.select().from(t.cupons).orderBy(desc(t.cupons.id));
  // A validade é gravada como o instante em que o cupom deixa de valer (meia-noite seguinte).
  return linhas.map((c) => ({
    ...c,
    validade: c.validade ? diaLocal(new Date(c.validade.getTime() - 1), fuso) : null,
  }));
}

export async function salvarCupom(db: Banco, dados: DadosCupom, id?: number): Promise<number> {
  const { fuso } = await lerConfiguracao(db);
  const codigo = normalizarCodigo(dados.codigo);
  const valores = {
    ...dados,
    codigo,
    validade: dados.validade ? instanteLocal(somarDias(dados.validade, 1), 0, fuso) : null,
  };
  const [repetido] = await db.select({ id: t.cupons.id }).from(t.cupons).where(eq(t.cupons.codigo, codigo));
  if (repetido && repetido.id !== id) {
    throw conflito("codigo_repetido", "Já existe um cupom com esse código.", { codigo: "Código já usado." });
  }
  const [linha] = id
    ? await db.update(t.cupons).set(valores).where(eq(t.cupons.id, id)).returning({ id: t.cupons.id })
    : await db.insert(t.cupons).values(valores).returning({ id: t.cupons.id });
  if (!linha) throw naoEncontrado("Cupom não encontrado.");
  return linha.id;
}

export async function excluirCupom(db: Banco, id: number): Promise<void> {
  const [linha] = await db.delete(t.cupons).where(eq(t.cupons.id, id)).returning({ id: t.cupons.id });
  if (!linha) throw naoEncontrado("Cupom não encontrado.");
}
