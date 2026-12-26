"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ErroApi } from "@/lib/api";
import type { CupomAplicado, Eu, ItemPedido, Loja } from "@/lib/tipos";
import { acoes, produtosDaLoja } from "./carrinho";
import { calcularItem, validarItem } from "@/lib/preco";

/** Loja vinda do servidor, mantida em dia no navegador (aberta/fechada, preços, esgotados). */
export function useLoja(inicial: Loja) {
  const [loja, setLoja] = useState(inicial);
  const recarregar = useCallback(async () => {
    const nova = await api<Loja>("/api/loja");
    setLoja(nova);
    return nova;
  }, []);
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState === "visible") recarregar().catch(() => {});
    };
    const intervalo = setInterval(atualizar, 60_000);
    document.addEventListener("visibilitychange", atualizar);
    window.addEventListener("online", atualizar);
    atualizar();
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", atualizar);
      window.removeEventListener("online", atualizar);
    };
  }, [recarregar]);
  return [loja, recarregar] as const;
}

/** Identificação do cliente neste aparelho. */
export function useEu() {
  const [eu, setEu] = useState<Eu | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const recarregar = useCallback(async () => {
    try {
      setEu(await api<Eu>("/api/eu"));
      setErro(null);
    } catch (e) {
      setErro(e instanceof ErroApi ? e.mensagem : "Não foi possível carregar seus dados.");
    }
  }, []);
  useEffect(() => {
    queueMicrotask(recarregar);
  }, [recarregar]);
  return { eu, setEu, erro, recarregar };
}

/** Consulta o cupom guardado sempre que o subtotal muda. */
export function useCupom(codigo: string | null, subtotal: number) {
  const [resultado, setResultado] = useState<{
    codigo: string;
    subtotal: number;
    cupom: CupomAplicado | null;
    erro: string | null;
  } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const pedido = useRef(0);
  useEffect(() => {
    if (!codigo || subtotal <= 0) return;
    const n = ++pedido.current;
    api<CupomAplicado>("/api/cupom", { corpo: { codigo, subtotal } }).then(
      (cupom) => n === pedido.current && setResultado({ codigo, subtotal, cupom, erro: null }),
      (e: unknown) =>
        n === pedido.current &&
        setResultado({ codigo, subtotal, cupom: null, erro: e instanceof ErroApi ? e.mensagem : "Cupom indisponível." }),
    );
  }, [codigo, subtotal, tentativa]);

  const atualizado = resultado && resultado.codigo === codigo && resultado.subtotal === subtotal ? resultado : null;
  return {
    cupom: atualizado?.cupom ?? null,
    erro: atualizado?.erro ?? null,
    carregando: Boolean(codigo) && subtotal > 0 && !atualizado,
    conferir: () => setTentativa((t) => t + 1),
  };
}

/** "Pedir de novo": põe no carrinho o que ainda pode ser pedido e devolve os nomes que ficaram de fora. */
export async function pedirDeNovo(itens: ItemPedido[]): Promise<string[]> {
  const produtos = produtosDaLoja(await api<Loja>("/api/loja"));
  const fora: string[] = [];
  for (const antigo of itens) {
    const item = {
      produtoId: antigo.produtoId,
      tamanhoId: antigo.tamanhoId,
      quantidade: antigo.quantidade,
      opcoes: [...antigo.complementos, ...antigo.adicionais].map(({ opcaoId, quantidade }) => ({ opcaoId, quantidade })),
      observacao: antigo.observacao,
    };
    const produto = produtos.get(item.produtoId);
    if (!produto || validarItem(produto, item)) fora.push(antigo.nome);
    else acoes.salvar(item, produto.nome, calcularItem(produto, item).precoUnitario);
  }
  return fora;
}
