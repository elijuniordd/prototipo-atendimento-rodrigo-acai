import { reais, enderecoEmLinha, mascararTelefone } from './formato.js';

export class ErroPedido extends Error {}

export const STATUS = {
  recebido: { nome: 'Recebido', cliente: 'Pedido recebido', acao: null },
  aceito: { nome: 'Aceito', cliente: 'Aceito pelo restaurante', acao: 'Aceitar pedido' },
  preparo: { nome: 'Em preparo', cliente: 'Em preparo', acao: 'Começar preparo' },
  saiu: { nome: 'Saiu para entrega', cliente: 'Saiu para entrega', acao: 'Saiu para entrega' },
  pronto: { nome: 'Pronto para retirada', cliente: 'Pronto para retirada', acao: 'Pronto para retirada' },
  entregue: { nome: 'Entregue', cliente: 'Entregue', acao: 'Marcar como entregue' },
  cancelado: { nome: 'Cancelado', cliente: 'Pedido cancelado', acao: 'Cancelar pedido' },
};

export const etapasDo = (tipo) =>
  ['recebido', 'aceito', 'preparo', tipo === 'entrega' ? 'saiu' : 'pronto', 'entregue'];

export const proximoStatus = (pedido) => {
  const etapas = etapasDo(pedido.tipo);
  const i = etapas.indexOf(pedido.status);
  return i < 0 ? null : etapas[i + 1] ?? null;
};

export const encerrado = (pedido) => ['entregue', 'cancelado'].includes(pedido.status);

export const PAGAMENTOS = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
};

/** Limites de escolha de um grupo para o tamanho escolhido. max 0 = sem limite. */
export function limitesDoGrupo(grupo, tamanho) {
  if (!grupo.porTamanho) return { min: grupo.min, max: grupo.max, visivel: true };
  const max = tamanho?.inclusos ?? 0;
  return { min: Math.min(grupo.min, max), max, visivel: max > 0 };
}

/**
 * Confere e calcula um item da sacola usando os preços do cardápio.
 * Usado na tela (para mostrar o valor) e no servidor (que é quem decide o valor cobrado).
 */
export function montarItem(cardapio, item) {
  const produto = cardapio.produtos.find((p) => p.id === item?.produtoId);
  if (!produto || !produto.ativo) throw new ErroPedido('Um dos produtos da sacola não está mais disponível.');

  const quantidade = Number(item.quantidade);
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 50) throw new ErroPedido('Quantidade inválida.');

  let tamanho = null;
  if (produto.tamanhos.length) {
    tamanho = produto.tamanhos.find((t) => t.id === item.tamanhoId);
    if (!tamanho) throw new ErroPedido(`Escolha o tamanho de ${produto.nome}.`);
  }

  let unitario = tamanho ? tamanho.preco : produto.preco;
  const grupos = [];
  const escolhas = {};
  for (const id of produto.grupos) {
    const grupo = cardapio.grupos.find((g) => g.id === id);
    if (!grupo) continue;
    const { min, max, visivel } = limitesDoGrupo(grupo, tamanho);
    const pedidas = Array.isArray(item.opcoes?.[id]) ? [...new Set(item.opcoes[id])] : [];
    if (!visivel && pedidas.length) throw new ErroPedido(`${grupo.nome}: não disponível nesse tamanho.`);
    if (!visivel) continue;
    const opcoes = pedidas.map((oid) => {
      const opcao = grupo.opcoes.find((o) => o.id === oid && o.ativo);
      if (!opcao) throw new ErroPedido(`Uma opção de ${produto.nome} acabou. Monte o item de novo.`);
      return opcao;
    });
    if (max && opcoes.length > max) throw new ErroPedido(`${grupo.nome}: escolha até ${max}.`);
    if (opcoes.length < min) throw new ErroPedido(`${grupo.nome}: escolha pelo menos ${min}.`);
    if (!opcoes.length) continue;
    unitario += opcoes.reduce((s, o) => s + o.preco, 0);
    escolhas[id] = opcoes.map((o) => o.id);
    grupos.push({ nome: grupo.nome, opcoes: opcoes.map((o) => ({ nome: o.nome, preco: o.preco })) });
  }

  return {
    nome: produto.nome,
    tamanho: tamanho?.nome ?? null,
    grupos,
    observacao: String(item.observacao ?? '').trim().slice(0, 200),
    quantidade,
    unitario,
    total: unitario * quantidade,
    origem: { produtoId: produto.id, tamanhoId: tamanho?.id ?? null, opcoes: escolhas },
  };
}

/** Desconto do cupom em centavos. Lança ErroPedido quando o cupom não vale para o pedido. */
export function descontoDoCupom(cupom, { subtotal, taxa, hoje, primeiraCompra }) {
  if (!cupom || !cupom.ativo) throw new ErroPedido('Cupom não encontrado.');
  if (cupom.validade && cupom.validade < hoje) throw new ErroPedido('Esse cupom já venceu.');
  if (subtotal < cupom.minimo) throw new ErroPedido(`Esse cupom vale para pedidos a partir de ${reais(cupom.minimo)}.`);
  if (cupom.primeiraCompra && !primeiraCompra) throw new ErroPedido('Esse cupom vale só na primeira compra.');
  if (cupom.tipo === 'frete') return taxa;
  if (cupom.tipo === 'percentual') return Math.round((subtotal * cupom.valor) / 100);
  return Math.min(cupom.valor, subtotal);
}

const linhasDoItem = (i) => [
  `*${i.quantidade}x ${i.nome}${i.tamanho ? ` ${i.tamanho}` : ''}* (${reais(i.total)})`,
  ...i.grupos.map((g) => `   ${g.nome}: ${g.opcoes.map((o) => o.nome + (o.preco ? ` (+${reais(o.preco)})` : '')).join(', ')}`),
  ...(i.observacao ? [`   Obs.: ${i.observacao}`] : []),
];

/** Texto do pedido que o cliente envia para o WhatsApp da loja. */
export function mensagemDoPedido(pedido, loja, link) {
  const e = pedido.endereco;
  const linhas = [
    `*Pedido nº ${pedido.numero} - ${loja.nome}*`, '',
    `Cliente: ${pedido.nome}`,
    `Telefone: ${mascararTelefone(pedido.telefone)}`, '',
    ...pedido.itens.flatMap(linhasDoItem), '',
    `Subtotal: ${reais(pedido.subtotal)}`,
  ];
  if (pedido.tipo === 'entrega') linhas.push(`Entrega: ${pedido.taxa ? reais(pedido.taxa) : 'grátis'}`);
  if (pedido.desconto) linhas.push(`Desconto (${pedido.cupom}): -${reais(pedido.desconto)}`);
  linhas.push(`*Total: ${reais(pedido.total)}*`, '');
  linhas.push(`Pagamento: ${PAGAMENTOS[pedido.pagamento]}${pedido.trocoPara ? ` (troco para ${reais(pedido.trocoPara)})` : ''}`);
  if (pedido.tipo === 'entrega') {
    linhas.push(`*Entregar em:* ${enderecoEmLinha(e)}`);
    if (e.referencia) linhas.push(`Referência: ${e.referencia}`);
  } else linhas.push('*Retirada na loja*');
  if (pedido.observacao) linhas.push(`Observação: ${pedido.observacao}`);
  linhas.push('', `Acompanhe o pedido: ${link}`);
  return linhas.join('\n');
}

/** Texto que a loja manda para o cliente a cada mudança de status. */
export function mensagemDeStatus(pedido, loja, link) {
  const frases = {
    recebido: 'recebemos seu pedido',
    aceito: 'seu pedido foi aceito',
    preparo: 'seu pedido está em preparo',
    saiu: 'seu pedido saiu para entrega',
    pronto: 'seu pedido está pronto para retirada',
    entregue: 'seu pedido foi entregue. Bom apetite!',
    cancelado: `seu pedido foi cancelado${pedido.motivo ? `. Motivo: ${pedido.motivo}` : ''}`,
  };
  return `Olá, ${pedido.nome.split(' ')[0]}! Aqui é do ${loja.nome}. Pedido nº ${pedido.numero}: ${frases[pedido.status]}\n\nAcompanhe: ${link}`;
}
