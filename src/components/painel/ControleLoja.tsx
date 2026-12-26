"use client";

import { useCallback, useEffect, useState } from "react";
import type { Configuracao, Loja } from "@/lib/tipos";
import { chamar, mensagemDe } from "./chamar";
import { Alerta, AreaTexto, Botao, Dialogo, juntar } from "./ui";

export const EVENTO_LOJA = "painel:loja";

/** Estado da loja no topo de todas as telas, com pausar e retomar pedidos. */
export function ControleLoja() {
  const [loja, setLoja] = useState<Loja | null>(null);
  const [aberto, setAberto] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const buscar = useCallback(async () => {
    try {
      setLoja(await chamar<Loja>("/api/loja"));
    } catch {
      // O aviso de conexão da lista de pedidos já cobre este caso.
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void buscar();
    const relogio = setInterval(buscar, 30_000);
    window.addEventListener(EVENTO_LOJA, buscar);
    return () => {
      clearInterval(relogio);
      window.removeEventListener(EVENTO_LOJA, buscar);
    };
  }, [buscar]);

  if (!loja) return null;
  const pausada = loja.motivoFechada === "pausada";
  const estado = pausada ? "Pausada" : loja.aberta ? "Aberta" : "Fechada";

  async function trocar(pausar: boolean) {
    setEnviando(true);
    setErro(null);
    try {
      const atual = await chamar<Configuracao>("/api/painel/configuracao");
      await chamar("/api/painel/configuracao", {
        metodo: "PUT",
        corpo: { ...atual, pausada: pausar, mensagemPausa: mensagem },
      });
      await buscar();
      setAberto(false);
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMensagem(loja.mensagemPausa);
          setErro(null);
          setAberto(true);
        }}
        className={juntar(
          "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-bold",
          pausada ? "border-morango bg-morango text-branco" : "border-polpa/30",
          !pausada && (loja.aberta ? "text-folha" : "text-morango"),
        )}
      >
        <span aria-hidden="true" className="size-2.5 rounded-full bg-current" />
        Loja {estado.toLowerCase()}
      </button>
      {aberto && (
        <Dialogo
          titulo={pausada ? "Pedidos pausados" : "Pausar pedidos"}
          onFechar={() => setAberto(false)}
          rodape={
            pausada ? (
              <>
                <Botao disabled={enviando} onClick={() => trocar(true)}>
                  Salvar mensagem
                </Botao>
                <Botao variante="principal" disabled={enviando} onClick={() => trocar(false)}>
                  Retomar pedidos
                </Botao>
              </>
            ) : (
              <Botao variante="marca" disabled={enviando} onClick={() => trocar(true)}>
                Pausar pedidos
              </Botao>
            )
          }
        >
          <div className="space-y-3">
            <p>
              {pausada
                ? "Os clientes veem o cardápio, mas não conseguem enviar pedidos."
                : loja.aberta
                  ? "A loja está recebendo pedidos. Ao pausar, o cardápio continua visível e ninguém consegue pedir."
                  : `A loja está fechada pelo horário${loja.proximaAberturaTexto ? ` e abre ${loja.proximaAberturaTexto}` : ""}. Pausando, ela continua sem receber pedidos mesmo dentro do horário.`}
            </p>
            <AreaTexto
              rotulo="Mensagem para os clientes"
              placeholder="Ex.: Muitos pedidos agora, voltamos em 30 minutos."
              maxLength={200}
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
            />
            {erro && <Alerta>{erro}</Alerta>}
          </div>
        </Dialogo>
      )}
    </>
  );
}
