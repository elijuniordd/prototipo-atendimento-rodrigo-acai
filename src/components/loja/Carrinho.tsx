"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { formatarDinheiro } from "@/lib/dinheiro";
import { QUANTIDADE_MAXIMA } from "@/lib/preco";
import type { Loja } from "@/lib/tipos";
import { acoes, useCarrinhoRevisado } from "./carrinho";
import { useCupom, useLoja } from "./dados";
import { FolhaDoEndereco } from "./FolhaProduto";
import { abrirProduto } from "./folhaProduto";
import { coresDoItem, resumoOpcoes } from "./formato";
import { Alerta, Carregando, Miniatura, Passo, Topo, Vazio } from "./ui";

export function CarrinhoTela({ inicial }: { inicial: Loja }) {
  const [loja] = useLoja(inicial);
  const { pronto, linhas, subtotal, cupom: codigo, problema, avisos, dispensarAvisos } = useCarrinhoRevisado(loja);
  const cupom = useCupom(codigo, subtotal);
  const falta = loja.pedidoMinimo - subtotal;
  const desconto = cupom.cupom?.desconto ?? 0;
  const bloqueio = problema ?? (falta > 0 ? `Faltam ${formatarDinheiro(falta)} para o pedido mínimo.` : null);

  return (
    <>
      <Topo />
      <main className="mx-auto max-w-2xl px-4 pb-36 pt-6">
        <h1 className="text-3xl">Seu carrinho</h1>
        {avisos.length > 0 && (
          <div className="mt-4">
            <Alerta tom="aviso">
              {avisos.map((a) => (
                <p key={a}>{a}</p>
              ))}
              <button type="button" className="botao-texto" onClick={dispensarAvisos}>
                Entendi
              </button>
            </Alerta>
          </div>
        )}
        {!pronto ? (
          <Carregando texto="Carregando o carrinho" />
        ) : linhas.length === 0 ? (
          <Vazio titulo="Carrinho vazio" texto="Escolha um açaí no cardápio e monte do seu jeito.">
            <Link href="/" className="botao botao-principal">
              Ver o cardápio
            </Link>
          </Vazio>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-[#e4d8ea]">
              {linhas.map((l) => (
                <li key={l.chave} className="flex gap-3 py-4">
                  <Miniatura imagemUrl={l.produto.imagemUrl} ilustracao={l.produto.ilustracao} cores={coresDoItem(l.calculado).length ? coresDoItem(l.calculado) : undefined} className="size-16" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-xl leading-tight">
                        {l.produto.nome}
                        {l.produto.tamanhos.length > 1 && `, ${l.calculado.tamanho}`}
                      </h2>
                      <strong className="shrink-0 tabular-nums">{formatarDinheiro(l.calculado.total)}</strong>
                    </div>
                    {resumoOpcoes(l.calculado) && <p className="mt-1 text-[0.9375rem] text-acai">{resumoOpcoes(l.calculado)}</p>}
                    {l.calculado.observacao && <p className="mt-1 text-[0.9375rem]">Obs.: {l.calculado.observacao}</p>}
                    {l.problema && <p className="mt-1 font-semibold text-morango">{l.problema}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4">
                      <Passo valor={l.item.quantidade} nome={l.produto.nome} minimo={1} maximo={QUANTIDADE_MAXIMA} aoMudar={(v) => acoes.quantidade(l.chave, v)} />
                      <button type="button" className="botao-texto" onClick={() => abrirProduto(l.produto.id, l.chave)}>
                        Editar<span className="sr-only"> {l.produto.nome}</span>
                      </button>
                      <button type="button" className="botao-texto !text-morango" onClick={() => acoes.remover(l.chave)}>
                        Remover<span className="sr-only"> {l.produto.nome}</span>
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2">
              <Link href="/" className="botao botao-contorno w-full">
                Adicionar mais itens
              </Link>
            </p>

            <Cupom codigo={codigo} carregando={cupom.carregando} erro={cupom.erro} descricao={cupom.cupom?.descricao} />

            <dl className="mt-6 space-y-1 text-lg">
              <Linha rotulo="Subtotal" valor={formatarDinheiro(subtotal)} />
              {desconto > 0 && <Linha rotulo="Desconto" valor={`- ${formatarDinheiro(desconto)}`} />}
              <div className="flex justify-between gap-3 text-[0.9375rem] text-acai">
                <dt>Taxa de entrega</dt>
                <dd>calculada na próxima etapa</dd>
              </div>
            </dl>

            <div className="fixed inset-x-0 bottom-0 border-t border-[#e4d8ea] bg-branco px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto max-w-2xl">
                {bloqueio && (
                  <p role="status" className="mb-2 text-center font-semibold">
                    {bloqueio}
                  </p>
                )}
                {bloqueio ? (
                  <button type="button" className="botao botao-principal w-full" disabled>
                    Continuar
                  </button>
                ) : (
                  <Link href="/finalizar" className="botao botao-principal w-full !justify-between">
                    <span>Continuar</span>
                    <span className="tabular-nums">{formatarDinheiro(subtotal - desconto)}</span>
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </main>
      <Suspense>
        <FolhaDoEndereco loja={loja} />
      </Suspense>
    </>
  );
}

export function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{rotulo}</dt>
      <dd className="tabular-nums">{valor}</dd>
    </div>
  );
}

function Cupom({ codigo, carregando, erro, descricao }: { codigo: string | null; carregando: boolean; erro: string | null; descricao?: string }) {
  const [texto, setTexto] = useState("");
  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    if (texto.trim()) acoes.cupom(texto.trim().toUpperCase().slice(0, 30));
  };
  if (codigo) {
    return (
      <div className="mt-6 rounded-xl bg-espuma px-4 py-2">
        <div className="flex items-center justify-between gap-3">
          <p>
            Cupom <strong>{codigo}</strong>
            <span role="status" className={`block text-sm font-semibold ${erro ? "text-morango" : "text-folha"}`}>
              {carregando ? "Conferindo" : (erro ?? descricao)}
            </span>
          </p>
          <button
            type="button"
            className="botao-texto"
            onClick={() => {
              setTexto("");
              acoes.cupom(null);
            }}
          >
            Tirar cupom
          </button>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={aplicar} className="mt-6">
      <label htmlFor="cupom" className="mb-1 block font-semibold">
        Tem um cupom?
      </label>
      <div className="flex gap-2">
        <input id="cupom" className="campo uppercase" autoCapitalize="characters" autoComplete="off" enterKeyHint="done" maxLength={30} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" className="botao botao-contorno shrink-0" disabled={!texto.trim()}>
          Aplicar
        </button>
      </div>
    </form>
  );
}
