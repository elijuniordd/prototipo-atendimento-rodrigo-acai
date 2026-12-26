"use client";

import { formatarDinheiro } from "@/lib/dinheiro";
import { ROTULOS_STATUS } from "@/lib/status";
import type { ItemPedido, LinhaOpcao, PedidoPainel } from "@/lib/tipos";
import { ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { haQuanto } from "../formatos";
import { Botao, juntar } from "../ui";
import { usePedidos } from "./ContextoPedidos";
import { linhaEndereco, proximaAcao, textoTroco, TOM_STATUS } from "./util";

export function Selo({ pedido }: { pedido: PedidoPainel }) {
  return (
    <span className={juntar("rounded px-2 py-0.5 text-sm font-bold", TOM_STATUS[pedido.status])}>
      {ROTULOS_STATUS[pedido.status]}
    </span>
  );
}

const nomes = (linhas: LinhaOpcao[]) =>
  linhas.map((l) => (l.quantidade > 1 ? `${l.quantidade}x ${l.nome}` : l.nome)).join(", ");

export function Itens({ itens }: { itens: ItemPedido[] }) {
  return (
    <ul className="divide-y divide-polpa/10">
      {itens.map((item, i) => (
        <li key={i} className="py-1.5">
          <p className="font-bold">
            {item.quantidade}x {item.nome} <span className="font-semibold text-polpa/75">{item.tamanho}</span>
          </p>
          {item.complementos.length > 0 && <p className="pl-4">{nomes(item.complementos)}</p>}
          {item.adicionais.length > 0 && (
            <p className="pl-4 font-semibold text-acai">Adicionais: {nomes(item.adicionais)}</p>
          )}
          {item.observacao && <p className="mt-0.5 bg-banana/35 px-2 py-1 font-semibold">Obs.: {item.observacao}</p>}
        </li>
      ))}
    </ul>
  );
}

export function Cartao({ pedido, onAbrir }: { pedido: PedidoPainel; onAbrir: (id: number) => void }) {
  const { agora, novos, marcarVisto, mudarStatus, ocupado } = usePedidos();
  const acao = proximaAcao(pedido);
  const novo = novos.has(pedido.id);
  const troco = textoTroco(pedido);

  return (
    <article
      aria-label={`Pedido ${pedido.numero}, ${pedido.nome}`}
      onClick={() => marcarVisto(pedido.id)}
      className={juntar("border bg-branco", novo ? "border-polpa ring-4 ring-banana" : "border-polpa/20")}
    >
      <div className="px-3 pt-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-2xl">
            #{pedido.numero}
            {novo && <span className="ml-2 rounded bg-banana px-2 align-middle font-texto text-sm font-bold">Novo</span>}
          </h3>
          <span className="text-sm font-semibold">{haQuanto(pedido.criadoEm, agora)}</span>
        </div>
        <p className="text-lg font-bold leading-tight break-words">{pedido.nome}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-bold text-acai">{pedido.tipo === "entrega" ? "Entrega" : "Retirada no balcão"}</span>
          {pedido.endereco && <span className="min-w-0 break-words">{linhaEndereco(pedido.endereco)}</span>}
        </p>
        <div className="mt-2 border-t border-polpa/15">
          <Itens itens={pedido.itens} />
        </div>
        {pedido.observacao && (
          <p className="mb-2 bg-banana/35 px-2 py-1 font-semibold break-words">
            Obs. do pedido: {pedido.observacao}
          </p>
        )}
        {pedido.motivoCancelamento && (
          <p className="mb-2 font-semibold text-morango">Motivo: {pedido.motivoCancelamento}</p>
        )}
        <div className="border-t border-polpa/15 py-2">
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold">{ROTULOS_PAGAMENTO[pedido.pagamento]}</span>
            <span className="text-xl font-bold whitespace-nowrap">{formatarDinheiro(pedido.total)}</span>
          </p>
          {troco && <p className="font-bold">{troco}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 px-3 pb-3">
        {acao ? (
          <Botao
            variante="principal"
            className="min-h-14 flex-[1_1_11rem] text-lg"
            disabled={ocupado === pedido.id}
            onClick={() => mudarStatus(pedido, acao.status)}
          >
            {ocupado === pedido.id ? "Salvando..." : acao.rotulo}
          </Botao>
        ) : (
          <div className="flex flex-1 items-center">
            <Selo pedido={pedido} />
          </div>
        )}
        <Botao
          className={acao ? "flex-[1_0_auto]" : ""}
          onClick={() => onAbrir(pedido.id)}
          aria-label={`Detalhes do pedido ${pedido.numero}`}
        >
          Detalhes
        </Botao>
      </div>
    </article>
  );
}
