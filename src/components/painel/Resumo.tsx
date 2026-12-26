"use client";

import { useState } from "react";
import { formatarDinheiro } from "@/lib/dinheiro";
import { diaLocal, somarDias } from "@/lib/horario";
import type { Resumo } from "@/lib/tipos";
import { ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { diaCompleto, diaCurto } from "./formatos";
import { usePedidos } from "./pedidos/ContextoPedidos";
import { Botao, Campo, Carregando, Titulo } from "./ui";
import { useCarregar } from "./useCarregar";

const PERIODOS = [
  ["hoje", "Hoje", 1],
  ["7", "7 dias", 7],
  ["30", "30 dias", 30],
] as const;

export function TelaResumo() {
  const { fuso } = usePedidos();
  const [periodo, setPeriodo] = useState<"hoje" | "7" | "30" | "outro">("7");
  const [datas, setDatas] = useState({ de: "", ate: "" });
  const [escolhido, setEscolhido] = useState<{ de: string; ate: string } | null>(null);
  const [hoje] = useState(() => new Date());

  const fim = diaLocal(hoje, fuso);
  const dias = PERIODOS.find(([id]) => id === periodo)?.[2];
  const faixa = dias ? { de: somarDias(fim, 1 - dias), ate: fim } : (escolhido ?? { de: somarDias(fim, -6), ate: fim });

  return (
    <div className="mx-auto max-w-3xl">
      <Titulo>Resumo</Titulo>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Período">
        {[...PERIODOS, ["outro", "Período"] as const].map(([id, rotulo]) => (
          <Botao
            key={id}
            variante={periodo === id ? "marca" : "contorno"}
            aria-pressed={periodo === id}
            onClick={() => {
              setPeriodo(id);
              if (id === "outro") setDatas({ de: faixa.de, ate: faixa.ate });
            }}
          >
            {rotulo}
          </Botao>
        ))}
      </div>
      {periodo === "outro" && (
        <form
          className="mb-4 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (datas.de && datas.ate) setEscolhido(datas);
          }}
        >
          <Campo rotulo="De" type="date" max={fim} value={datas.de} onChange={(e) => setDatas({ ...datas, de: e.target.value })} />
          <Campo rotulo="Até" type="date" max={fim} value={datas.ate} onChange={(e) => setDatas({ ...datas, ate: e.target.value })} />
          <Botao type="submit" variante="principal" className="col-span-2 sm:col-span-1">
            Ver período
          </Botao>
        </form>
      )}
      <Numeros key={`${faixa.de}:${faixa.ate}`} de={faixa.de} ate={faixa.ate} />
    </div>
  );
}

function Numeros({ de, ate }: { de: string; ate: string }) {
  const { dados, erro, recarregar } = useCarregar<Resumo>(`/api/painel/resumo?de=${de}&ate=${ate}`);
  if (!dados) return <Carregando erro={erro} onTentar={recarregar} />;
  const maior = Math.max(1, ...dados.porDia.map((d) => d.total));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-polpa/75">
          {de === ate ? diaCompleto(de) : `${diaCompleto(de)} a ${diaCompleto(ate)}`}. Pedidos cancelados ficam de fora.
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-polpa/15 py-3 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-sm font-semibold">Faturamento</dt>
            <dd className="text-3xl font-bold">{formatarDinheiro(dados.faturamento)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Pedidos</dt>
            <dd className="text-3xl font-bold">{dados.pedidos}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Ticket médio</dt>
            <dd className="text-3xl font-bold">{formatarDinheiro(dados.ticketMedio)}</dd>
          </div>
        </dl>
      </div>

      {dados.pedidos === 0 ? (
        <p className="text-polpa/75">Nenhum pedido neste período.</p>
      ) : (
        <>
          <section>
            <h2 className="mb-2 text-xl">Vendas por dia</h2>
            <ul aria-label="Gráfico de vendas por dia">
              {dados.porDia.map((d) => (
                <li key={d.dia} className="grid grid-cols-[3rem_1fr_6.5rem] items-center gap-2 py-0.5 text-sm">
                  <span>{diaCurto(d.dia)}</span>
                  <span aria-hidden="true" className="h-4 border-l border-polpa/40">
                    <span className="block h-full rounded-r bg-acai" style={{ width: `${(d.total / maior) * 100}%` }} />
                  </span>
                  <span className="text-right font-semibold tabular-nums">{formatarDinheiro(d.total)}</span>
                </li>
              ))}
            </ul>
            <details className="mt-2">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-acai">Ver como tabela</summary>
              <Tabela
                legenda="Vendas por dia"
                colunas={["Dia", "Pedidos", "Total"]}
                linhas={dados.porDia.map((d) => [diaCompleto(d.dia), d.pedidos, formatarDinheiro(d.total)])}
              />
            </details>
          </section>
          <section>
            <h2 className="mb-2 text-xl">Itens mais pedidos</h2>
            <Tabela
              legenda="Itens mais pedidos"
              colunas={["Item", "Qtd.", "Total"]}
              linhas={dados.itens.map((i) => [i.nome, i.quantidade, formatarDinheiro(i.total)])}
            />
          </section>
          <section>
            <h2 className="mb-2 text-xl">Por forma de pagamento</h2>
            <Tabela
              legenda="Por forma de pagamento"
              colunas={["Pagamento", "Pedidos", "Total"]}
              linhas={dados.porPagamento.map((p) => [ROTULOS_PAGAMENTO[p.pagamento], p.pedidos, formatarDinheiro(p.total)])}
            />
          </section>
        </>
      )}
    </div>
  );
}

function Tabela({ legenda, colunas, linhas }: { legenda: string; colunas: string[]; linhas: (string | number)[][] }) {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">{legenda}</caption>
      <thead>
        <tr className="border-b-2 border-polpa">
          {colunas.map((c, i) => (
            <th key={c} scope="col" className={i ? "py-1 pl-3 text-right" : "py-1"}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr key={String(linha[0])} className="border-b border-polpa/15">
            {linha.map((celula, i) => (
              <td key={i} className={i ? "py-1.5 pl-3 text-right tabular-nums whitespace-nowrap" : "py-1.5 break-words"}>
                {celula}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
