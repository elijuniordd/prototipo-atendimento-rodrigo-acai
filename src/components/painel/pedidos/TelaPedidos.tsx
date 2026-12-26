"use client";

import { useEffect, useState } from "react";
import { formatarDinheiro } from "@/lib/dinheiro";
import type { PedidoPainel, PedidosDoDia } from "@/lib/tipos";
import { chamar, mensagemDe } from "../chamar";
import { diaCompleto } from "../formatos";
import { Botao, Carregando, juntar } from "../ui";
import { Cartao } from "./Cartao";
import { usePedidos } from "./ContextoPedidos";
import { Detalhe } from "./Detalhe";

const COLUNAS = [
  { id: "recebidos", titulo: "Recebidos", status: ["recebido"], vazio: "Nenhum pedido esperando." },
  { id: "aceitos", titulo: "Aceitos", status: ["aceito"], vazio: "Nada na fila." },
  { id: "preparo", titulo: "Em preparo", status: ["em_preparo"], vazio: "Nada sendo preparado." },
  {
    id: "saida",
    titulo: "Saiu/Pronto",
    status: ["saiu_entrega", "pronto_retirada"],
    vazio: "Nada a caminho ou no balcão.",
  },
  { id: "fim", titulo: "Finalizados", status: ["entregue", "cancelado"], vazio: "Nada finalizado hoje." },
] as const;

type Coluna = (typeof COLUNAS)[number];

/** Na fila de trabalho o mais antigo vem primeiro; nos finalizados, o mais recente. */
function daColuna(pedidos: PedidoPainel[], coluna: Coluna): PedidoPainel[] {
  const lista = pedidos.filter((p) => (coluna.status as readonly string[]).includes(p.status));
  return coluna.id === "fim" ? lista : lista.reverse();
}

export function TelaPedidos() {
  const { pedidos, dia: hoje, erro, recarregar } = usePedidos();
  const [dia, setDia] = useState("");
  const [aba, setAba] = useState<Coluna["id"]>("recebidos");
  const [aberto, setAberto] = useState<number | null>(null);
  const [anterior, setAnterior] = useState<PedidosDoDia | null>(null);
  const [erroDia, setErroDia] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const [cidade, setCidade] = useState("");
  const outroDia = dia !== "" && dia !== hoje;

  useEffect(() => {
    chamar<{ pixCidade: string }>("/api/painel/configuracao")
      .then((c) => setCidade(c.pixCidade))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!outroDia) return;
    let ativo = true;
    chamar<PedidosDoDia>(`/api/painel/pedidos?dia=${dia}`)
      .then((d) => {
        if (!ativo) return;
        setAnterior(d);
        setErroDia(null);
      })
      .catch((e: unknown) => ativo && setErroDia(mensagemDe(e)));
    return () => {
      ativo = false;
    };
  }, [dia, outroDia, versao]);

  const listaDia = outroDia ? (anterior?.dia === dia ? anterior.pedidos : null) : pedidos;
  const pedidoAberto = listaDia?.find((p) => p.id === aberto) ?? null;
  const validos = listaDia?.filter((p) => p.status === "entregue") ?? [];

  const cartoes = (lista: PedidoPainel[], vazio: string) =>
    lista.length ? (
      lista.map((p) => <Cartao key={p.id} pedido={p} onAbrir={setAberto} />)
    ) : (
      <p className="px-1 py-4 text-polpa/75">{vazio}</p>
    );

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl">{outroDia ? `Pedidos de ${diaCompleto(dia)}` : "Pedidos de hoje"}</h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <span className="max-sm:sr-only">Dia</span>
            <input
              type="date"
              className="min-h-11 w-36 rounded-md border border-polpa/35 px-2 text-base sm:w-40"
              value={dia || (hoje ?? "")}
              max={hoje ?? undefined}
              onChange={(e) => setDia(e.target.value)}
            />
          </label>
          {outroDia && (
            <Botao variante="marca" onClick={() => setDia("")}>
              Voltar para hoje
            </Botao>
          )}
        </div>
      </div>

      {!listaDia ? (
        <Carregando
          erro={outroDia ? erroDia : erro}
          onTentar={() => (outroDia ? setVersao((v) => v + 1) : void recarregar())}
        />
      ) : outroDia ? (
        <>
          <p className="mb-3 font-semibold">
            {listaDia.length} {listaDia.length === 1 ? "pedido" : "pedidos"}, {validos.length} entregues somando{" "}
            {formatarDinheiro(validos.reduce((s, p) => s + p.total, 0))}
          </p>
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{cartoes(listaDia, "Nenhum pedido neste dia.")}</div>
        </>
      ) : (
        <>
          <div role="tablist" aria-label="Etapas" className="-mx-3 mb-3 grid grid-cols-5 border-b border-polpa/15 sm:-mx-5 lg:hidden">
            {COLUNAS.map((c) => {
              const quantos = daColuna(listaDia, c).length;
              const atual = aba === c.id;
              return (
                <button
                  key={c.id}
                  id={`aba-${c.id}`}
                  role="tab"
                  type="button"
                  aria-selected={atual}
                  aria-controls="painel-etapa"
                  onClick={() => setAba(c.id)}
                  className={juntar(
                    "flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center border-b-4 text-xs",
                    atual ? "border-acai font-bold text-acai" : "border-transparent font-semibold",
                  )}
                >
                  <span
                    className={juntar(
                      "min-w-7 rounded-full px-1 text-lg leading-6",
                      c.id === "recebidos" && quantos > 0 && "bg-banana text-polpa",
                    )}
                  >
                    {quantos}
                  </span>
                  {c.titulo}
                </button>
              );
            })}
          </div>

          <div id="painel-etapa" role="tabpanel" aria-labelledby={`aba-${aba}`} className="grid gap-3 md:grid-cols-2 lg:hidden">
            {cartoes(daColuna(listaDia, COLUNAS.find((c) => c.id === aba)!), COLUNAS.find((c) => c.id === aba)!.vazio)}
          </div>

          <div className="hidden gap-3 lg:grid lg:grid-cols-2 xl:grid-cols-4">
            {COLUNAS.slice(0, 4).map((c) => {
              const lista = daColuna(listaDia, c);
              return (
                <section key={c.id} aria-label={c.titulo} className="min-w-0 bg-espuma p-2">
                  <h2 className="mb-2 flex items-center justify-between px-1 text-lg">
                    {c.titulo}
                    <span className={juntar("min-w-8 rounded-full px-2 text-center font-texto text-base", c.id === "recebidos" && lista.length ? "bg-banana" : "bg-branco")}>
                      {lista.length}
                    </span>
                  </h2>
                  <div className="space-y-3">{cartoes(lista, c.vazio)}</div>
                </section>
              );
            })}
          </div>

          <details className="mt-5 hidden lg:block">
            <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold">
              Finalizados de hoje ({daColuna(listaDia, COLUNAS[4]).length})
            </summary>
            <div className="mt-2 grid grid-cols-2 items-start gap-3 xl:grid-cols-4">
              {cartoes(daColuna(listaDia, COLUNAS[4]), COLUNAS[4].vazio)}
            </div>
          </details>
        </>
      )}

      {pedidoAberto && (
        <Detalhe
          key={pedidoAberto.id}
          pedido={pedidoAberto}
          cidade={cidade}
          onFechar={() => setAberto(null)}
          onMudado={() => outroDia && setVersao((v) => v + 1)}
        />
      )}
    </>
  );
}
