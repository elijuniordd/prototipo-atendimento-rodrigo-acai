const formatador = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarDinheiro(centavos: number): string {
  return formatador.format(centavos / 100);
}

/** Lê "12", "12,5", "R$ 1.234,56" e devolve centavos; nulo se não for um valor válido. */
export function lerDinheiro(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s/g, "");
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo.replace(/\./g, "").replace(",", ".")) * 100);
}
