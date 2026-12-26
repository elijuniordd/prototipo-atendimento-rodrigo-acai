import type { ItemPedido } from "@/lib/tipos";

export function mascaraTelefone(texto: string): string {
  let d = texto.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  const corte = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`;
}

export function resumoOpcoes(item: ItemPedido): string {
  return [...item.complementos, ...item.adicionais]
    .map((l) => (l.quantidade > 1 ? `${l.quantidade}x ${l.nome}` : l.nome))
    .join(", ");
}

export const coresDoItem = (item: ItemPedido): string[] => [...item.complementos, ...item.adicionais].map((l) => l.cor);

export const hora = (iso: string | Date, fuso?: string) =>
  new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: fuso }).format(new Date(iso));

export const dataHora = (iso: string, fuso?: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: fuso }).format(
    new Date(iso),
  );

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
