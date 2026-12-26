import { formatarDinheiro } from "@/lib/dinheiro";
import { proximoStatus } from "@/lib/status";
import type { Endereco, PedidoPainel, StatusPedido } from "@/lib/tipos";

export const ACOES: Partial<Record<StatusPedido, string>> = {
  aceito: "Aceitar pedido",
  em_preparo: "Iniciar preparo",
  saiu_entrega: "Saiu para entrega",
  pronto_retirada: "Pronto para retirada",
  entregue: "Marcar como entregue",
};

export const proximaAcao = (p: PedidoPainel) => {
  const status = proximoStatus(p.tipo, p.status);
  return status ? { status, rotulo: ACOES[status] ?? "Avançar" } : null;
};

export const textoTroco = (p: PedidoPainel): string | null => {
  if (p.pagamento !== "dinheiro") return null;
  if (!p.trocoPara || p.trocoPara === p.total) return "Sem troco";
  const levar = p.tipo === "entrega" ? "levar" : "separar";
  return `Troco para ${formatarDinheiro(p.trocoPara)}: ${levar} ${formatarDinheiro(p.trocoPara - p.total)}`;
};

export const linhaEndereco = (e: Endereco) =>
  `${e.rua}, ${e.numero} - ${e.bairro}${e.complemento ? ` (${e.complemento})` : ""}`;

export const linkMapa = (e: Endereco, cidade: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [`${e.rua}, ${e.numero}`, e.bairro, cidade].filter(Boolean).join(", "),
  )}`;

/** Selos de status: a cor acompanha sempre o texto. */
export const TOM_STATUS: Record<StatusPedido, string> = {
  recebido: "bg-banana text-polpa",
  aceito: "bg-espuma text-acai",
  em_preparo: "bg-acai text-branco",
  saiu_entrega: "bg-polpa text-branco",
  pronto_retirada: "bg-polpa text-branco",
  entregue: "bg-folha text-branco",
  cancelado: "bg-morango text-branco",
};
