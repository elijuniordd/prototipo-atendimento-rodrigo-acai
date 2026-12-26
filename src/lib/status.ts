import type { StatusPedido, TipoEntrega } from "./tipos";

export const STATUS: readonly StatusPedido[] = [
  "recebido",
  "aceito",
  "em_preparo",
  "saiu_entrega",
  "pronto_retirada",
  "entregue",
  "cancelado",
];

export const ROTULOS_STATUS: Record<StatusPedido, string> = {
  recebido: "Recebido",
  aceito: "Aceito pelo restaurante",
  em_preparo: "Em preparo",
  saiu_entrega: "Saiu para entrega",
  pronto_retirada: "Pronto para retirada",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

/** Etapas do caminho normal de um pedido, em ordem. */
export function etapas(tipo: TipoEntrega): StatusPedido[] {
  return ["recebido", "aceito", "em_preparo", tipo === "entrega" ? "saiu_entrega" : "pronto_retirada", "entregue"];
}

export function statusFinal(status: StatusPedido): boolean {
  return status === "entregue" || status === "cancelado";
}

export function proximoStatus(tipo: TipoEntrega, status: StatusPedido): StatusPedido | null {
  const lista = etapas(tipo);
  const indice = lista.indexOf(status);
  return indice >= 0 ? (lista[indice + 1] ?? null) : null;
}

export function statusAnterior(tipo: TipoEntrega, status: StatusPedido): StatusPedido | null {
  const lista = etapas(tipo);
  const indice = lista.indexOf(status);
  return indice > 0 ? lista[indice - 1] : null;
}

/** Avançar uma etapa, voltar uma etapa (correção) ou cancelar um pedido não finalizado. */
export function podeTrocar(tipo: TipoEntrega, de: StatusPedido, para: StatusPedido): boolean {
  if (para === "cancelado") return !statusFinal(de);
  return para === proximoStatus(tipo, de) || para === statusAnterior(tipo, de);
}
