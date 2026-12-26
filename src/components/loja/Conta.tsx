"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ErroApi } from "@/lib/api";
import { formatarTelefone } from "@/lib/telefone";
import type { Eu } from "@/lib/tipos";
import { useEu } from "./dados";
import { FormularioEntrar } from "./Identificacao";
import { Alerta, Campo, Carregando, Topo, Vazio } from "./ui";

const EXPLICACAO =
  "Não usamos senha. Seus endereços e pedidos ficam ligados ao seu telefone neste aparelho: em outro celular ou navegador eles não aparecem.";

export function ContaTela() {
  const { eu, setEu, erro, recarregar } = useEu();
  const [edicao, setEdicao] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const executar = async (acao: () => Promise<void>, ok: string) => {
    setOcupado(true);
    setFalha(null);
    setAviso(null);
    try {
      await acao();
      setAviso(ok);
    } catch (e) {
      setFalha(e instanceof ErroApi ? e.mensagem : "Algo deu errado. Tente de novo.");
    }
    setOcupado(false);
  };

  return (
    <>
      <Topo />
      <main className="mx-auto max-w-lg px-4 pb-12 pt-6">
        <h1 className="text-3xl">{eu && !eu.cliente ? "Entrar" : "Minha conta"}</h1>
        {erro ? (
          <Vazio titulo="Não deu para carregar" texto={erro}>
            <button type="button" className="botao botao-principal" onClick={recarregar}>
              Tentar de novo
            </button>
          </Vazio>
        ) : !eu ? (
          <Carregando texto="Carregando seus dados" />
        ) : !eu.cliente ? (
          <>
            <p className="mb-5 mt-2">{EXPLICACAO}</p>
            <FormularioEntrar aoEntrar={setEu} />
          </>
        ) : (
          <>
            <p className="mt-2">{EXPLICACAO}</p>
            <form
              className="mt-6 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const nome = (edicao ?? eu.cliente!.nome).trim();
                if (nome.length < 2) return setFalha("Informe o seu nome.");
                executar(async () => {
                  setEu(await api<Eu>("/api/eu", { metodo: "PATCH", corpo: { nome } }));
                  setEdicao(null);
                }, "Nome salvo.");
              }}
            >
              <Campo rotulo="Nome" autoComplete="name" maxLength={60} value={edicao ?? eu.cliente.nome} onChange={(e) => setEdicao(e.target.value)} />
              <p>
                <span className="block font-semibold">Telefone</span>
                {formatarTelefone(eu.cliente.telefone)}
              </p>
              <button type="submit" className="botao botao-contorno" disabled={ocupado || edicao === null}>
                Salvar nome
              </button>
            </form>
            <p role="status" className="mt-2 font-semibold text-folha">
              {aviso}
            </p>
            {falha && <Alerta>{falha}</Alerta>}

            <h2 className="mt-6 text-2xl">Endereços salvos</h2>
            {eu.enderecos.length === 0 ? (
              <p className="mt-2">Nenhum ainda. O endereço é guardado quando você faz um pedido com entrega.</p>
            ) : (
              <ul className="divide-y divide-[#e4d8ea]">
                {eu.enderecos.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                    <span>
                      <strong>
                        {e.rua}, {e.numero}
                      </strong>
                      <span className="block text-sm">{[e.bairro, e.complemento, e.referencia].filter(Boolean).join(", ")}</span>
                    </span>
                    <button
                      type="button"
                      className="botao-texto !text-morango"
                      disabled={ocupado}
                      onClick={() =>
                        executar(async () => {
                          await api(`/api/eu/enderecos/${e.id}`, { metodo: "DELETE" });
                          await recarregar();
                        }, "Endereço removido.")
                      }
                    >
                      Remover<span className="sr-only"> {e.rua}, {e.numero}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-8 flex flex-col gap-2">
              <Link href="/pedidos" className="botao botao-contorno">
                Meus pedidos
              </Link>
              <button
                type="button"
                className="botao botao-texto justify-center"
                disabled={ocupado}
                onClick={() =>
                  executar(async () => {
                    await api("/api/sair", { corpo: {} });
                    await recarregar();
                  }, "")
                }
              >
                Sair
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}

export function EntrarTela() {
  const router = useRouter();
  return (
    <>
      <Topo />
      <main className="mx-auto max-w-lg px-4 pb-12 pt-6">
        <h1 className="text-3xl">Entrar</h1>
        <p className="mb-5 mt-2">{EXPLICACAO}</p>
        <FormularioEntrar aoEntrar={() => router.replace("/pedidos")} />
      </main>
    </>
  );
}
