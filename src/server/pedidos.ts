import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { formatarDinheiro } from "@/lib/dinheiro";
import { gerarPix } from "@/lib/pix";
import { calcularItem, calcularTotais, validarItem } from "@/lib/preco";
import type {
  Configuracao,
  Endereco,
  Evento,
  ItemPedido,
  NovoPedido,
  PedidoCliente,
  PedidoCriado,
  PedidoNaLista,
} from "@/lib/tipos";
import { linkWhatsApp, montarMensagemPedido } from "@/lib/whatsapp";
import { novoToken, type SessaoCliente } from "./auth";
import { lerCardapio } from "./cardapio";
import { guardarEndereco, listarEnderecos, resolverEndereco } from "./clientes";
import { avaliarCupom, consumirCupom } from "./cupons";
import type { Banco } from "./db";
import * as t from "./db/esquema";
import { conflito, invalido, naoEncontrado } from "./erros";
import { lerConfiguracao, pagamentosAceitos, situacao } from "./loja";

export type LinhaPedido = typeof t.pedidos.$inferSelect;

export const linkPedido = (siteUrl: string, token: string) => `${siteUrl}/pedido/${token}`;

function waDaLoja(config: Configuracao, p: LinhaPedido, siteUrl: string): string | null {
  if (!config.whatsapp) return null;
  return linkWhatsApp(config.whatsapp, montarMensagemPedido({ ...p, link: linkPedido(siteUrl, p.token) }));
}

export async function lerEventos(db: Banco, ids: number[]): Promise<Map<number, Evento[]>> {
  const mapa = new Map<number, Evento[]>(ids.map((id) => [id, []]));
  if (ids.length === 0) return mapa;
  const linhas = await db
    .select()
    .from(t.pedidoEventos)
    .where(inArray(t.pedidoEventos.pedidoId, ids))
    .orderBy(asc(t.pedidoEventos.em), asc(t.pedidoEventos.id));
  for (const e of linhas) mapa.get(e.pedidoId)?.push({ status: e.status, em: e.em.toISOString() });
  return mapa;
}

async function pedidoDaChave(db: Banco, aparelhoId: number, chave: string): Promise<LinhaPedido | undefined> {
  const [linha] = await db
    .select()
    .from(t.pedidos)
    .where(and(eq(t.pedidos.aparelhoId, aparelhoId), eq(t.pedidos.chave, chave)));
  return linha;
}

async function montarItens(db: Banco, pedido: NovoPedido): Promise<ItemPedido[]> {
  const produtos = new Map((await lerCardapio(db)).flatMap((c) => c.produtos.map((p) => [p.id, p] as const)));
  return pedido.itens.map((item) => {
    const produto = produtos.get(item.produtoId);
    if (!produto) throw invalido("item_indisponivel", "Um item do carrinho não está mais no cardápio.");
    const problema = validarItem(produto, item);
    if (problema) throw invalido("item_indisponivel", problema);
    return calcularItem(produto, item);
  });
}

async function enderecoDoPedido(
  db: Banco,
  sessao: SessaoCliente,
  pedido: NovoPedido,
  porBairro: boolean,
): Promise<Endereco> {
  if (pedido.enderecoId) {
    const salvo = (await listarEnderecos(db, sessao.aparelhoId)).find((e) => e.id === pedido.enderecoId);
    if (!salvo) throw invalido("endereco_invalido", "Endereço não encontrado. Informe novamente.");
    return resolverEndereco(db, salvo, porBairro);
  }
  if (!pedido.endereco) throw invalido("endereco_obrigatorio", "Informe o endereço de entrega.");
  const endereco = await resolverEndereco(db, pedido.endereco, porBairro);
  await guardarEndereco(db, sessao.aparelhoId, endereco);
  return endereco;
}

async function gravar(db: Banco, sessao: SessaoCliente, pedido: NovoPedido, agora: Date): Promise<LinhaPedido> {
  return db.transaction(async (tx) => {
    const config = await lerConfiguracao(tx);
    const { aberta, motivoFechada, proxima } = situacao(config, agora);
    if (!aberta) {
      const mensagem =
        motivoFechada === "pausada"
          ? config.mensagemPausa || "A loja pausou os pedidos por enquanto."
          : `A loja está fechada${proxima ? `. Abrimos ${proxima.texto}` : ""}.`;
      throw conflito("loja_fechada", mensagem);
    }
    if (pedido.tipo === "entrega" ? !config.aceitaEntrega : !config.aceitaRetirada) {
      throw invalido("tipo_indisponivel", "Esta forma de receber o pedido está indisponível.");
    }
    if (!pagamentosAceitos(config).includes(pedido.pagamento)) {
      throw invalido("pagamento_indisponivel", "Esta forma de pagamento não é aceita.");
    }

    const itens = await montarItens(tx, pedido);
    const subtotal = itens.reduce((soma, i) => soma + i.total, 0);
    if (subtotal < config.pedidoMinimo) {
      throw invalido("pedido_minimo", `O pedido mínimo é de ${formatarDinheiro(config.pedidoMinimo)} em itens.`);
    }

    let endereco: Endereco | null = null;
    let taxa = 0;
    if (pedido.tipo === "entrega") {
      const porBairro = config.taxaModo === "bairro";
      endereco = await enderecoDoPedido(tx, sessao, pedido, porBairro);
      if (porBairro && endereco.bairroId) {
        const [bairro] = await tx.select().from(t.bairros).where(eq(t.bairros.id, endereco.bairroId));
        taxa = bairro.taxa;
      } else {
        taxa = config.taxaFixa;
      }
    }

    const avaliacao = pedido.cupom ? await avaliarCupom(tx, pedido.cupom, subtotal, agora) : null;
    const totais = calcularTotais(subtotal, avaliacao?.desconto ?? 0, taxa);
    if (totais.total !== pedido.totalEsperado) {
      throw conflito("total_mudou", `O total mudou para ${formatarDinheiro(totais.total)}. Confira e confirme.`, {
        total: String(totais.total),
      });
    }

    const trocoPara = pedido.pagamento === "dinheiro" ? (pedido.trocoPara ?? null) : null;
    if (trocoPara !== null && trocoPara < totais.total) {
      throw invalido("troco_insuficiente", "O troco deve ser para um valor maior ou igual ao total.", {
        trocoPara: "Menor que o total.",
      });
    }
    if (avaliacao) await consumirCupom(tx, avaliacao.cupom.id, agora);

    const [linha] = await tx
      .insert(t.pedidos)
      .values({
        token: novoToken(),
        chave: pedido.chave,
        clienteId: sessao.clienteId,
        aparelhoId: sessao.aparelhoId,
        nome: sessao.nome,
        telefone: sessao.telefone,
        tipo: pedido.tipo,
        endereco,
        itens,
        ...totais,
        cupomId: avaliacao?.cupom.id ?? null,
        cupom: avaliacao?.cupom.codigo ?? null,
        pagamento: pedido.pagamento,
        trocoPara,
        observacao: pedido.observacao ?? "",
        criadoEm: agora,
        atualizadoEm: agora,
      })
      .returning();
    await tx.insert(t.pedidoEventos).values({ pedidoId: linha.id, status: "recebido", em: agora });
    return linha;
  });
}

export async function criarPedido(
  db: Banco,
  sessao: SessaoCliente,
  pedido: NovoPedido,
  siteUrl: string,
  agora = new Date(),
): Promise<PedidoCriado> {
  let linha = await pedidoDaChave(db, sessao.aparelhoId, pedido.chave);
  if (!linha) {
    try {
      linha = await gravar(db, sessao, pedido, agora);
    } catch (erro) {
      // Envio repetido em paralelo: a outra requisição gravou primeiro (conflito na chave ou no cupom).
      linha = await pedidoDaChave(db, sessao.aparelhoId, pedido.chave);
      if (!linha) throw erro;
    }
  }
  const config = await lerConfiguracao(db);
  return { token: linha.token, numero: linha.numero, total: linha.total, waUrl: waDaLoja(config, linha, siteUrl) };
}

const resumido = (p: LinhaPedido): PedidoNaLista => ({
  token: p.token,
  numero: p.numero,
  status: p.status,
  tipo: p.tipo,
  total: p.total,
  criadoEm: p.criadoEm.toISOString(),
  itens: p.itens,
});

export function detalhado(p: LinhaPedido, eventos: Evento[]) {
  return {
    ...resumido(p),
    atualizadoEm: p.atualizadoEm.toISOString(),
    nome: p.nome,
    subtotal: p.subtotal,
    desconto: p.desconto,
    taxa: p.taxa,
    cupom: p.cupom,
    pagamento: p.pagamento,
    trocoPara: p.trocoPara,
    observacao: p.observacao,
    motivoCancelamento: p.motivoCancelamento,
    eventos,
  };
}

export async function listarPedidosDoAparelho(db: Banco, aparelhoId: number): Promise<PedidoNaLista[]> {
  const linhas = await db
    .select()
    .from(t.pedidos)
    .where(eq(t.pedidos.aparelhoId, aparelhoId))
    .orderBy(desc(t.pedidos.criadoEm))
    .limit(30);
  return linhas.map(resumido);
}

export async function lerPedido(
  db: Banco,
  token: string,
  sessao: SessaoCliente | null,
  siteUrl: string,
): Promise<PedidoCliente> {
  const [p] = await db.select().from(t.pedidos).where(eq(t.pedidos.token, token));
  if (!p) throw naoEncontrado("Pedido não encontrado.");
  const config = await lerConfiguracao(db);
  const doAparelho = sessao?.aparelhoId === p.aparelhoId;
  const eventos = (await lerEventos(db, [p.id])).get(p.id) ?? [];
  const dados = detalhado(p, eventos);

  const mostraPix = p.pagamento === "pix" && config.pixChave && p.status !== "cancelado" && p.status !== "entregue";
  return {
    ...dados,
    doAparelho,
    nome: doAparelho ? p.nome : p.nome.split(" ")[0],
    observacao: doAparelho ? p.observacao : "",
    itens: doAparelho ? p.itens : p.itens.map((i) => ({ ...i, observacao: "" })),
    telefone: doAparelho ? p.telefone : null,
    endereco: doAparelho ? p.endereco : null,
    loja: { nome: config.nome, whatsapp: config.whatsapp, endereco: config.endereco },
    tempo:
      p.tipo === "entrega"
        ? { min: config.tempoEntregaMin, max: config.tempoEntregaMax }
        : { min: config.tempoRetiradaMin, max: config.tempoRetiradaMax },
    pix: mostraPix
      ? {
          copiaECola: gerarPix({
            chave: config.pixChave,
            nome: config.pixNome,
            cidade: config.pixCidade,
            valor: p.total,
            txid: `PEDIDO${p.numero}`,
          }),
          chave: config.pixChave,
          nome: config.pixNome,
        }
      : null,
    waUrl: doAparelho ? waDaLoja(config, p, siteUrl) : null,
  };
}
