import type { ItemCarrinho, ItemPedido, LinhaOpcao, Opcao, Produto, TipoCupom, TipoGrupo } from "./tipos";

export const QUANTIDADE_MAXIMA = 50;

interface Escolha {
  opcao: Opcao;
  tipo: TipoGrupo;
  quantidade: number;
}

function escolhas(produto: Produto, item: ItemCarrinho): Escolha[] {
  const lista: Escolha[] = [];
  for (const grupo of produto.grupos) {
    for (const opcao of grupo.opcoes) {
      const quantidade = item.opcoes
        .filter((o) => o.opcaoId === opcao.id)
        .reduce((soma, o) => soma + o.quantidade, 0);
      if (quantidade > 0) lista.push({ opcao, tipo: grupo.tipo, quantidade });
    }
  }
  return lista;
}

/**
 * Calcula o item sem validar as regras de escolha (use `validarItem`).
 * As unidades grátis abatem sempre os complementos mais caros, então a ordem da escolha não muda o valor.
 */
export function calcularItem(produto: Produto, item: ItemCarrinho): ItemPedido {
  const tamanho = produto.tamanhos.find((t) => t.id === item.tamanhoId) ?? produto.tamanhos[0];
  const selecionadas = escolhas(produto, item);

  const gratisPorOpcao = new Map<number, number>();
  let restantes = tamanho?.gratis ?? 0;
  const maisCaras = selecionadas
    .filter((e) => e.tipo === "complemento")
    .sort((a, b) => b.opcao.preco - a.opcao.preco || a.opcao.id - b.opcao.id);
  for (const escolha of maisCaras) {
    const gratis = Math.min(restantes, escolha.quantidade);
    gratisPorOpcao.set(escolha.opcao.id, gratis);
    restantes -= gratis;
  }

  const complementos: LinhaOpcao[] = [];
  const adicionais: LinhaOpcao[] = [];
  let precoUnitario = tamanho?.preco ?? 0;
  for (const { opcao, tipo, quantidade } of selecionadas) {
    const gratis = gratisPorOpcao.get(opcao.id) ?? 0;
    const preco = (quantidade - gratis) * opcao.preco;
    precoUnitario += preco;
    (tipo === "complemento" ? complementos : adicionais).push({
      opcaoId: opcao.id,
      nome: opcao.nome,
      cor: opcao.cor,
      quantidade,
      gratis,
      preco,
    });
  }

  return {
    produtoId: produto.id,
    nome: produto.nome,
    ilustracao: produto.ilustracao,
    tamanhoId: tamanho?.id ?? 0,
    tamanho: tamanho?.nome ?? "",
    quantidade: item.quantidade,
    precoUnitario,
    total: precoUnitario * item.quantidade,
    complementos,
    adicionais,
    observacao: item.observacao?.trim() ?? "",
  };
}

/** Devolve o primeiro problema do item, ou nulo se ele pode ser pedido. */
export function validarItem(produto: Produto, item: ItemCarrinho): string | null {
  if (!produto.disponivel) return `${produto.nome} está indisponível no momento.`;
  const tamanho = produto.tamanhos.find((t) => t.id === item.tamanhoId);
  if (!tamanho?.disponivel) return `O tamanho escolhido de ${produto.nome} está indisponível.`;
  if (!Number.isInteger(item.quantidade) || item.quantidade < 1 || item.quantidade > QUANTIDADE_MAXIMA) {
    return `A quantidade deve ficar entre 1 e ${QUANTIDADE_MAXIMA}.`;
  }

  const opcoesDoProduto = new Map(produto.grupos.flatMap((g) => g.opcoes.map((o) => [o.id, o] as const)));
  const vistas = new Set<number>();
  for (const escolha of item.opcoes) {
    const opcao = opcoesDoProduto.get(escolha.opcaoId);
    if (!opcao) return `Há uma opção que não faz parte de ${produto.nome}.`;
    if (!opcao.disponivel) return `${opcao.nome} acabou. Escolha outra opção.`;
    if (vistas.has(opcao.id) || !Number.isInteger(escolha.quantidade) || escolha.quantidade < 1) {
      return `Quantidade inválida de ${opcao.nome}.`;
    }
    vistas.add(opcao.id);
  }

  for (const grupo of produto.grupos) {
    let total = 0;
    for (const opcao of grupo.opcoes) {
      const quantidade = item.opcoes.find((o) => o.opcaoId === opcao.id)?.quantidade ?? 0;
      if (quantidade > grupo.maxPorOpcao) {
        return `Escolha no máximo ${grupo.maxPorOpcao} de ${opcao.nome}.`;
      }
      total += quantidade;
    }
    if (total < grupo.minimo) return `Escolha pelo menos ${grupo.minimo} em ${grupo.nome}.`;
    if (total > grupo.maximo) return `Escolha no máximo ${grupo.maximo} em ${grupo.nome}.`;
  }
  return null;
}

export function calcularDesconto(cupom: { tipo: TipoCupom; valor: number }, subtotal: number): number {
  const bruto = cupom.tipo === "percentual" ? Math.round((subtotal * cupom.valor) / 100) : cupom.valor;
  return Math.max(0, Math.min(bruto, subtotal));
}

export function calcularTotais(subtotal: number, desconto: number, taxa: number) {
  return { subtotal, desconto, taxa, total: subtotal - desconto + taxa };
}
