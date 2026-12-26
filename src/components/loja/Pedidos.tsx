"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ErroApi } from "@/lib/api";
import { formatarDinheiro } from "@/lib/dinheiro";
import { ROTULOS_STATUS } from "@/lib/status";
import type { PedidoNaLista } from "@/lib/tipos";
import { pedirDeNovo } from "./dados";
import { dataHora } from "./formato";
import { Alerta, Carregando, Topo, Vazio } from "./ui";

export function PedidosTela({ fuso }: { fuso: string }) {
  const router = useRouter();
  const [pedidos, setPedidos] = useState<PedidoNaLista[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [repetindo, setRepetindo] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      // Sem identificação não há o que listar; consultar antes evita um erro 401.
      const eu = await api<{ cliente: unknown }>("/api/eu");
      setPedidos(eu.cliente ? (await api<{ pedidos: PedidoNaLista[] }>("/api/pedidos")).pedidos : []);
    } catch (e) {
      setErro(e instanceof ErroApi ? e.mensagem : "Não foi possível carregar os pedidos.");
    }
  }, []);
  useEffect(() => {
    queueMicrotask(carregar);
  }, [carregar]);

  const repetir = async (pedido: PedidoNaLista) => {
    setRepetindo(pedido.token);
    setAviso(null);
    try {
      const fora = await pedirDeNovo(pedido.itens);
      if (fora.length === pedido.itens.length) setAviso("Os itens deste pedido não estão disponíveis agora.");
      else router.push("/carrinho");
    } catch (e) {
      setAviso(e instanceof ErroApi ? e.mensagem : "Não foi possível repetir o pedido.");
    }
    setRepetindo(null);
  };

  return (
    <>
      <Topo />
      <main className="mx-auto max-w-2xl px-4 pb-12 pt-6">
        <h1 className="text-3xl">Meus pedidos</h1>
        {aviso && (
          <div className="mt-3">
            <Alerta>{aviso}</Alerta>
          </div>
        )}
        {erro ? (
          <Vazio titulo="Não deu para carregar" texto={erro}>
            <button type="button" className="botao botao-principal" onClick={carregar}>
              Tentar de novo
            </button>
          </Vazio>
        ) : !pedidos ? (
          <Carregando texto="Carregando pedidos" />
        ) : pedidos.length === 0 ? (
          <Vazio titulo="Nenhum pedido ainda" texto="Os pedidos feitos neste aparelho aparecem aqui.">
            <Link href="/" className="botao botao-principal">
              Ver o cardápio
            </Link>
            <Link href="/entrar" className="botao-texto">
              Já pedi aqui, quero entrar
            </Link>
          </Vazio>
        ) : (
          <ul className="divide-y divide-[#e4d8ea]">
            {pedidos.map((p) => (
              <li key={p.token} className="py-4">
                <div className="flex justify-between gap-3">
                  <h2 className="text-xl">Pedido #{p.numero}</h2>
                  <strong className="tabular-nums">{formatarDinheiro(p.total)}</strong>
                </div>
                <p className="text-sm">
                  {dataHora(p.criadoEm, fuso)}. <strong className={p.status === "cancelado" ? "text-morango" : p.status === "entregue" ? "text-folha" : "text-acai"}>{ROTULOS_STATUS[p.status]}</strong>
                </p>
                <p className="mt-1">{p.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(", ")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link href={`/pedido/${p.token}`} className="botao botao-contorno">
                    Ver pedido
                  </Link>
                  <button type="button" className="botao botao-contorno" disabled={repetindo !== null} onClick={() => repetir(p)}>
                    {repetindo === p.token ? "Montando o carrinho" : "Pedir de novo"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
