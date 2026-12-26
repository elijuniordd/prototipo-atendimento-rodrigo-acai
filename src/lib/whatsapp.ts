import { formatarDinheiro } from "./dinheiro";
import { formatarTelefone } from "./telefone";
import type { Endereco, ItemPedido, LinhaOpcao, Pagamento, StatusPedido, TipoEntrega } from "./tipos";

export { formatarTelefone, normalizarTelefone } from "./telefone";

export const ROTULOS_PAGAMENTO: Record<Pagamento, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  debito: "Cartão de débito",
  credito: "Cartão de crédito",
};

/** Tira de textos digitados o que mudaria a formatação da mensagem (negrito, itálico, linhas novas). */
export function neutralizar(texto: string): string {
  return texto
    .replace(/[*_~`]/g, "")
    .replace(/[\s\p{Cc}\u2028\u2029]+/gu, " ")
    .trim();
}

export function linkWhatsApp(numero: string, mensagem: string): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(mensagem)}`;
}

export interface PedidoParaMensagem {
  numero: number;
  nome: string;
  telefone: string;
  tipo: TipoEntrega;
  endereco: Endereco | null;
  itens: ItemPedido[];
  subtotal: number;
  desconto: number;
  cupom: string | null;
  taxa: number;
  total: number;
  pagamento: Pagamento;
  trocoPara: number | null;
  observacao: string;
  link: string;
}

function linhaOpcoes(rotulo: string, linhas: LinhaOpcao[]): string | null {
  if (linhas.length === 0) return null;
  const texto = linhas
    .map((l) => {
      const nome = l.quantidade > 1 ? `${l.quantidade}x ${neutralizar(l.nome)}` : neutralizar(l.nome);
      return l.preco > 0 ? `${nome} (+${formatarDinheiro(l.preco)})` : nome;
    })
    .join(", ");
  return `   ${rotulo}: ${texto}`;
}

function textoEndereco(e: Endereco): string {
  const base = `${neutralizar(e.rua)}, ${neutralizar(e.numero)} - ${neutralizar(e.bairro)}`;
  const complemento = e.complemento ? ` (${neutralizar(e.complemento)})` : "";
  const referencia = e.referencia ? `\nReferência: ${neutralizar(e.referencia)}` : "";
  return `${base}${complemento}${referencia}`;
}

export function montarMensagemPedido(p: PedidoParaMensagem): string {
  const linhas: (string | null)[] = [
    `*Novo pedido #${p.numero}*`,
    `Nome: ${neutralizar(p.nome)}`,
    `Telefone: ${formatarTelefone(p.telefone)}`,
    "",
    "*Itens*",
  ];
  for (const item of p.itens) {
    linhas.push(
      `*${item.quantidade}x ${neutralizar(item.nome)}* (${neutralizar(item.tamanho)}) - ${formatarDinheiro(item.total)}`,
      linhaOpcoes("Complementos", item.complementos),
      linhaOpcoes("Adicionais", item.adicionais),
      item.observacao ? `   Obs.: ${neutralizar(item.observacao)}` : null,
    );
  }
  linhas.push(
    "",
    `Subtotal: ${formatarDinheiro(p.subtotal)}`,
    p.desconto > 0 ? `Desconto (${neutralizar(p.cupom ?? "")}): -${formatarDinheiro(p.desconto)}` : null,
    p.tipo === "entrega" ? `Taxa de entrega: ${formatarDinheiro(p.taxa)}` : null,
    `*Total: ${formatarDinheiro(p.total)}*`,
    "",
    p.tipo === "entrega" ? "*Entrega*" : "*Retirada no balcão*",
    p.tipo === "entrega" && p.endereco ? textoEndereco(p.endereco) : null,
    "",
    `Pagamento: ${ROTULOS_PAGAMENTO[p.pagamento]}`,
    p.pagamento === "dinheiro"
      ? p.trocoPara
        ? `Troco para ${formatarDinheiro(p.trocoPara)}`
        : "Sem troco"
      : null,
    p.observacao ? `Observação: ${neutralizar(p.observacao)}` : null,
    "",
    `Acompanhar: ${p.link}`,
  );
  return linhas.filter((l): l is string => l !== null).join("\n");
}

/** Mensagem pronta do dono para o cliente, conforme o status do pedido. */
export function mensagemStatus(dados: {
  status: StatusPedido;
  numero: number;
  nome: string;
  loja: string;
  motivo?: string | null;
  link: string;
}): string {
  const primeiroNome = neutralizar(dados.nome).split(" ")[0];
  const pedido = `seu pedido *#${dados.numero}*`;
  const frases: Record<StatusPedido, string> = {
    recebido: `recebemos ${pedido}. Já vamos confirmar.`,
    aceito: `${pedido} foi aceito.`,
    em_preparo: `${pedido} está sendo preparado.`,
    saiu_entrega: `${pedido} saiu para entrega.`,
    pronto_retirada: `${pedido} está pronto para retirada.`,
    entregue: `${pedido} foi entregue. Obrigado pela preferência!`,
    cancelado: `${pedido} foi cancelado.${dados.motivo ? ` Motivo: ${neutralizar(dados.motivo)}` : ""}`,
  };
  return `Olá, ${primeiroNome}! Aqui é da ${neutralizar(dados.loja)}: ${frases[dados.status]}\n\nAcompanhe: ${dados.link}`;
}
