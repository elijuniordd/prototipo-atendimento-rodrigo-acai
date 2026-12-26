"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { calcularItem, QUANTIDADE_MAXIMA, validarItem } from "@/lib/preco";
import type { ItemCarrinho, ItemPedido, Loja, Produto } from "@/lib/tipos";

export interface LinhaCarrinho {
  chave: string;
  item: ItemCarrinho;
  nome: string;
  /** Preço unitário visto por último, para avisar quando mudar. */
  unitario: number;
}

export interface Carrinho {
  linhas: LinhaCarrinho[];
  cupom: string | null;
}

export interface LinhaRevisada extends LinhaCarrinho {
  produto: Produto;
  calculado: ItemPedido;
  problema: string | null;
}

const ARMAZEM = "rodrigo-acai:carrinho";
const VAZIO: Carrinho = { linhas: [], cupom: null };

function itemValido(valor: unknown): valor is LinhaCarrinho {
  const l = valor as Partial<LinhaCarrinho> | null;
  const i = l?.item;
  return (
    typeof l?.chave === "string" &&
    typeof l.nome === "string" &&
    typeof l.unitario === "number" &&
    typeof i?.produtoId === "number" &&
    typeof i.tamanhoId === "number" &&
    Number.isInteger(i.quantidade) &&
    Array.isArray(i.opcoes) &&
    i.opcoes.every((o) => typeof o?.opcaoId === "number" && typeof o.quantidade === "number")
  );
}

let textoLido: string | null | undefined;
let atual: Carrinho = VAZIO;
const ouvintes = new Set<() => void>();

/** Lê o armazenamento com proteção: navegação privada ou dado corrompido viram carrinho vazio. */
function ler(): Carrinho {
  let texto: string | null = null;
  try {
    texto = localStorage.getItem(ARMAZEM);
  } catch {
    return atual;
  }
  if (texto === textoLido) return atual;
  textoLido = texto;
  try {
    const dados = JSON.parse(texto ?? "null") as Partial<Carrinho> | null;
    atual = {
      linhas: Array.isArray(dados?.linhas) ? dados.linhas.filter(itemValido) : [],
      cupom: typeof dados?.cupom === "string" ? dados.cupom : null,
    };
  } catch {
    atual = VAZIO;
  }
  return atual;
}

function gravar(mudar: (carrinho: Carrinho) => Carrinho) {
  atual = mudar(ler());
  try {
    textoLido = JSON.stringify(atual);
    localStorage.setItem(ARMAZEM, textoLido);
  } catch {
    textoLido = undefined; // sem armazenamento, o carrinho vale só nesta visita
  }
  ouvintes.forEach((avisar) => avisar());
}

function assinar(avisar: () => void) {
  ouvintes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    ouvintes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

const limitar = (quantidade: number) => Math.min(QUANTIDADE_MAXIMA, Math.max(1, quantidade));
export const novaChave = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

export const acoes = {
  /** Sem `chave`, acrescenta; com `chave`, substitui a linha editada. */
  salvar(item: ItemCarrinho, nome: string, unitario: number, chave?: string) {
    gravar((c) => {
      const linha = { chave: chave ?? novaChave(), item, nome, unitario };
      const existe = c.linhas.some((l) => l.chave === linha.chave);
      return { ...c, linhas: existe ? c.linhas.map((l) => (l.chave === linha.chave ? linha : l)) : [...c.linhas, linha] };
    });
  },
  quantidade(chave: string, quantidade: number) {
    gravar((c) => ({
      ...c,
      linhas: c.linhas.map((l) => (l.chave === chave ? { ...l, item: { ...l.item, quantidade: limitar(quantidade) } } : l)),
    }));
  },
  remover(chave: string) {
    gravar((c) => ({ ...c, linhas: c.linhas.filter((l) => l.chave !== chave) }));
  },
  cupom(cupom: string | null) {
    gravar((c) => ({ ...c, cupom }));
  },
  limpar() {
    gravar(() => VAZIO);
  },
  ajustar(remover: string[], precos: Map<string, number>) {
    gravar((c) => ({
      ...c,
      linhas: c.linhas
        .filter((l) => !remover.includes(l.chave))
        .map((l) => ({ ...l, unitario: precos.get(l.chave) ?? l.unitario })),
    }));
  },
};

/** Nulo enquanto o navegador ainda não leu o armazenamento (servidor e primeira renderização). */
export const useCarrinho = (): Carrinho | null => useSyncExternalStore(assinar, ler, () => null);

export const produtosDaLoja = (loja: Loja) =>
  new Map(loja.categorias.flatMap((c) => c.produtos.map((p) => [p.id, p] as const)));

/** Confere cada linha contra o cardápio atual: tira o que saiu e avisa sobre preço novo. */
export function useCarrinhoRevisado(loja: Loja) {
  const carrinho = useCarrinho();
  const [avisos, setAvisos] = useState<string[]>([]);

  const revisao = useMemo(() => {
    const produtos = produtosDaLoja(loja);
    const linhas: LinhaRevisada[] = [];
    const sumiram: LinhaCarrinho[] = [];
    for (const linha of carrinho?.linhas ?? []) {
      const produto = produtos.get(linha.item.produtoId);
      if (!produto || !produto.tamanhos.some((t) => t.id === linha.item.tamanhoId)) {
        sumiram.push(linha);
        continue;
      }
      linhas.push({
        ...linha,
        produto,
        calculado: calcularItem(produto, linha.item),
        problema: validarItem(produto, linha.item),
      });
    }
    return { linhas, sumiram };
  }, [carrinho, loja]);

  useEffect(() => {
    const mudaram = revisao.linhas.filter((l) => !l.problema && l.calculado.precoUnitario !== l.unitario);
    if (mudaram.length === 0 && revisao.sumiram.length === 0) return;
    const novos = [
      ...revisao.sumiram.map((l) => `${l.nome} saiu do cardápio e foi retirado do carrinho.`),
      ...mudaram.map((l) => `O preço de ${l.nome} mudou.`),
    ];
    // O aviso nasce da troca que se faz aqui no armazenamento (um sistema externo).
    queueMicrotask(() => setAvisos((antes) => [...new Set([...antes, ...novos])]));
    acoes.ajustar(
      revisao.sumiram.map((l) => l.chave),
      new Map(mudaram.map((l) => [l.chave, l.calculado.precoUnitario])),
    );
  }, [revisao]);

  return {
    pronto: carrinho !== null,
    linhas: revisao.linhas,
    cupom: carrinho?.cupom ?? null,
    subtotal: revisao.linhas.reduce((s, l) => s + l.calculado.total, 0),
    quantidade: revisao.linhas.reduce((s, l) => s + l.item.quantidade, 0),
    problema: revisao.linhas.find((l) => l.problema)?.problema ?? null,
    avisos,
    dispensarAvisos: () => setAvisos([]),
  };
}
