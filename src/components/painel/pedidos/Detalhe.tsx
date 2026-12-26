"use client";

import { useState } from "react";
import { formatarDinheiro } from "@/lib/dinheiro";
import { ROTULOS_STATUS, statusAnterior, statusFinal } from "@/lib/status";
import type { PedidoPainel } from "@/lib/tipos";
import { formatarTelefone, ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { hora } from "../formatos";
import { Alerta, Botao, Campo, classesBotao, Dialogo } from "../ui";
import { Itens, Selo } from "./Cartao";
import { Comanda } from "./Comanda";
import { usePedidos } from "./ContextoPedidos";
import { linhaEndereco, linkMapa, proximaAcao, textoTroco } from "./util";

const MOTIVOS = [
  "Item em falta",
  "Loja fechando",
  "Fora da área de entrega",
  "Não conseguimos falar com o cliente",
  "Cliente desistiu",
  "Pedido repetido",
];

export function Detalhe({
  pedido,
  cidade,
  onFechar,
  onMudado,
}: {
  pedido: PedidoPainel;
  cidade: string;
  onFechar: () => void;
  onMudado?: () => void;
}) {
  const { fuso, nomeLoja, mudarStatus, ocupado, falha } = usePedidos();
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [outro, setOutro] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [mudou, setMudou] = useState(false);
  const acao = proximaAcao(pedido);
  const anterior = pedido.status === "cancelado" ? null : statusAnterior(pedido.tipo, pedido.status);
  const troco = textoTroco(pedido);
  const ocupadoAqui = ocupado === pedido.id;

  async function trocar(...[status, texto]: [PedidoPainel["status"], string?]) {
    const novo = await mudarStatus(pedido, status, texto);
    if (novo) {
      setMudou(true);
      setCancelando(false);
      onMudado?.();
    }
  }

  function cancelar() {
    const texto = [motivo, outro.trim()].filter(Boolean).join(". ");
    if (!texto) return setErro("Escolha ou escreva o motivo.");
    setErro(null);
    void trocar("cancelado", texto.slice(0, 200));
  }

  if (cancelando) {
    return (
      <Dialogo
        titulo={`Cancelar pedido #${pedido.numero}`}
        onFechar={() => setCancelando(false)}
        rodape={
          <>
            <Botao onClick={() => setCancelando(false)}>Não cancelar</Botao>
            <Botao variante="perigo" disabled={ocupadoAqui} onClick={cancelar}>
              Cancelar o pedido
            </Botao>
          </>
        }
      >
        <fieldset>
          <legend className="mb-2 font-semibold">Motivo (o cliente vê este texto)</legend>
          {MOTIVOS.map((m) => (
            <label key={m} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="motivo"
                className="size-5 accent-acai"
                checked={motivo === m}
                onChange={() => setMotivo(m)}
              />
              {m}
            </label>
          ))}
        </fieldset>
        <div className="mt-2">
          <Campo rotulo="Outro motivo ou detalhe" maxLength={150} value={outro} onChange={(e) => setOutro(e.target.value)} />
        </div>
        {(erro ?? falha) && (
          <div className="mt-3">
            <Alerta>{erro ?? falha}</Alerta>
          </div>
        )}
      </Dialogo>
    );
  }

  return (
    <Dialogo
      titulo={`Pedido #${pedido.numero}`}
      onFechar={onFechar}
      rodape={
        <>
          <Botao onClick={() => window.print()}>Imprimir comanda</Botao>
          {acao && (
            <Botao variante="principal" disabled={ocupadoAqui} onClick={() => trocar(acao.status)}>
              {acao.rotulo}
            </Botao>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Selo pedido={pedido} />
          <span className="font-semibold text-acai">
            {pedido.tipo === "entrega" ? "Entrega" : "Retirada no balcão"}
          </span>
        </div>
        {falha && <Alerta>{falha}</Alerta>}
        {mudou && (
          <a
            href={pedido.waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${classesBotao("marca")} w-full`}
          >
            Avisar o cliente no WhatsApp
          </a>
        )}
        <div>
          <p className="text-lg font-bold break-words">{pedido.nome}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a href={`tel:+${pedido.telefone}`} className={classesBotao()}>
              Ligar {formatarTelefone(pedido.telefone)}
            </a>
            <a href={pedido.waUrl} target="_blank" rel="noopener noreferrer" className={classesBotao()}>
              WhatsApp
            </a>
          </div>
        </div>
        {pedido.endereco && (
          <div>
            <p className="break-words">{linhaEndereco(pedido.endereco)}</p>
            {pedido.endereco.referencia && <p className="break-words">Referência: {pedido.endereco.referencia}</p>}
            <a
              href={linkMapa(pedido.endereco, cidade)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-semibold text-acai underline"
            >
              Abrir no mapa
            </a>
          </div>
        )}
        <div className="border-y border-polpa/15">
          <Itens itens={pedido.itens} />
        </div>
        {pedido.observacao && (
          <p className="bg-banana/35 px-2 py-1 font-semibold break-words">Obs. do pedido: {pedido.observacao}</p>
        )}
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
          <dt>Subtotal</dt>
          <dd className="text-right">{formatarDinheiro(pedido.subtotal)}</dd>
          {pedido.desconto > 0 && (
            <>
              <dt>Desconto {pedido.cupom}</dt>
              <dd className="text-right">-{formatarDinheiro(pedido.desconto)}</dd>
            </>
          )}
          {pedido.tipo === "entrega" && (
            <>
              <dt>Taxa de entrega</dt>
              <dd className="text-right">{formatarDinheiro(pedido.taxa)}</dd>
            </>
          )}
          <dt className="text-lg font-bold">Total</dt>
          <dd className="text-right text-lg font-bold">{formatarDinheiro(pedido.total)}</dd>
          <dt>Pagamento</dt>
          <dd className="text-right">{ROTULOS_PAGAMENTO[pedido.pagamento]}</dd>
        </dl>
        {troco && <p className="font-bold">{troco}</p>}
        <div>
          <h3 className="text-lg">Horários</h3>
          <ol>
            {pedido.eventos.map((e, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{ROTULOS_STATUS[e.status]}</span>
                <span className="font-semibold">{hora(e.em, fuso)}</span>
              </li>
            ))}
          </ol>
          {pedido.motivoCancelamento && (
            <p className="font-semibold text-morango">Motivo: {pedido.motivoCancelamento}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {anterior && (
            <Botao disabled={ocupadoAqui} onClick={() => trocar(anterior)}>
              Voltar para {ROTULOS_STATUS[anterior].toLowerCase()}
            </Botao>
          )}
          {!statusFinal(pedido.status) && (
            <Botao variante="perigo" onClick={() => setCancelando(true)}>
              Cancelar pedido
            </Botao>
          )}
        </div>
      </div>
      <Comanda pedido={pedido} loja={nomeLoja} fuso={fuso} />
    </Dialogo>
  );
}
