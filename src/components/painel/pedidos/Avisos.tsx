"use client";

import { useEffect } from "react";
import { ROTULOS_STATUS } from "@/lib/status";
import { Botao, classesBotao } from "../ui";
import { usePedidos } from "./ContextoPedidos";

/** Barra que aparece depois de cada troca: avisar o cliente ou desfazer. */
export function AvisosPedido() {
  const { aviso, falha, fecharAvisos, mudarStatus } = usePedidos();

  useEffect(() => {
    if (!aviso && !falha) return;
    const prazo = setTimeout(fecharAvisos, 15_000);
    return () => clearTimeout(prazo);
    // `fecharAvisos` muda a cada desenho; o prazo só recomeça quando há outro aviso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aviso, falha]);

  if (!aviso && !falha) return null;
  const desfazivel = aviso && aviso.pedido.status !== "cancelado";

  return (
    <div
      role={falha ? "alert" : "status"}
      className="fixed inset-x-2 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl rounded-xl bg-polpa p-3 text-branco shadow-xl lg:bottom-4 lg:left-52"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 font-semibold">
          {falha ??
            (aviso && `Pedido #${aviso.pedido.numero}: ${ROTULOS_STATUS[aviso.pedido.status].toLowerCase()}.`)}
        </p>
        <Botao variante="discreto" className="!text-branco hover:!bg-branco/10" onClick={fecharAvisos}>
          Fechar
        </Botao>
      </div>
      {aviso && (
        <div className="mt-1 flex flex-wrap gap-2">
          <a
            href={aviso.pedido.waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${classesBotao("contorno")} !border-branco`}
          >
            Avisar no WhatsApp
          </a>
          {desfazivel && (
            <Botao
              className="!border-branco/60 !bg-transparent !text-branco"
              onClick={() => mudarStatus(aviso.pedido, aviso.anterior)}
            >
              Desfazer
            </Botao>
          )}
        </div>
      )}
    </div>
  );
}
