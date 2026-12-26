"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Desenho } from "@/components/marca/Desenho";
import { api, ErroApi } from "@/lib/api";
import { formatarDinheiro } from "@/lib/dinheiro";
import { etapas, ROTULOS_STATUS, statusFinal } from "@/lib/status";
import { formatarTelefone } from "@/lib/telefone";
import type { PedidoCliente, StatusPedido } from "@/lib/tipos";
import { ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { Linha } from "./Carrinho";
import { CopoMontado, type Forma } from "./CopoMontado";
import { pedirDeNovo } from "./dados";
import { retirarEnvio } from "./envio";
import { coresDoItem, dataHora, hora, resumoOpcoes } from "./formato";
import { Alerta, Carregando, Miniatura, Topo, Vazio } from "./ui";

/** Quanto o copo está cheio em cada etapa. */
const NIVEL: Record<StatusPedido, number> = {
  recebido: 0.18,
  aceito: 0.34,
  em_preparo: 0.68,
  saiu_entrega: 1,
  pronto_retirada: 1,
  entregue: 1,
  cancelado: 0,
};

const FRASES: Record<StatusPedido, string> = {
  recebido: "A loja recebeu o seu pedido e já vai confirmar.",
  aceito: "Pedido confirmado. Logo começa o preparo.",
  em_preparo: "Seu açaí está sendo montado.",
  saiu_entrega: "O entregador está a caminho.",
  pronto_retirada: "Pode buscar no balcão.",
  entregue: "Bom apetite!",
  cancelado: "Este pedido não vai ser preparado.",
};

function usePedido(token: string) {
  const [pedido, setPedido] = useState<PedidoCliente | null>(null);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const emCurso = useRef(false);

  const buscar = useCallback(async () => {
    if (emCurso.current) return;
    emCurso.current = true;
    try {
      setPedido(await api<PedidoCliente>(`/api/pedidos/${encodeURIComponent(token)}`, { sinal: AbortSignal.timeout(15_000) }));
      setErro(null);
    } catch (e) {
      setErro(e instanceof ErroApi ? e : new ErroApi("sem_conexao", "Sem conexão. Confira a internet e tente de novo.", 0));
    } finally {
      emCurso.current = false;
    }
  }, [token]);

  const parado = (pedido && statusFinal(pedido.status)) || erro?.status === 404;
  useEffect(() => {
    queueMicrotask(buscar);
    if (parado) return;
    const atualizar = () => {
      if (document.visibilityState === "visible") buscar();
    };
    const semRede = () => setErro(new ErroApi("sem_conexao", "Sem conexão.", 0));
    const intervalo = setInterval(atualizar, 5000);
    document.addEventListener("visibilitychange", atualizar);
    window.addEventListener("online", atualizar);
    window.addEventListener("pageshow", atualizar);
    window.addEventListener("offline", semRede);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", atualizar);
      window.removeEventListener("online", atualizar);
      window.removeEventListener("pageshow", atualizar);
      window.removeEventListener("offline", semRede);
    };
  }, [buscar, parado]);

  return { pedido, erro, buscar };
}

export function AcompanharTela({ token, fuso }: { token: string; fuso: string }) {
  const { pedido, erro, buscar } = usePedido(token);

  // Logo depois de finalizar: abre o WhatsApp na mesma aba; voltar mostra esta página.
  useEffect(() => {
    const url = retirarEnvio(token);
    if (url) window.location.assign(url);
  }, [token]);

  return (
    <>
      <Topo voltar="/" rotuloVoltar="Cardápio" />
      {!pedido ? (
        erro ? (
          <main>
            <Vazio titulo={erro.status === 404 ? "Pedido não encontrado" : "Não deu para carregar"} texto={erro.status === 404 ? "Confira o link ou veja os pedidos deste aparelho." : erro.mensagem}>
              {erro.status === 404 ? (
                <Link href="/pedidos" className="botao botao-principal">
                  Meus pedidos
                </Link>
              ) : (
                <button type="button" className="botao botao-principal" onClick={buscar}>
                  Tentar de novo
                </button>
              )}
            </Vazio>
          </main>
        ) : (
          <main>
            <h1 className="sr-only">Acompanhar pedido</h1>
            <Carregando texto="Carregando o pedido" />
          </main>
        )
      ) : (
        <Detalhes pedido={pedido} fuso={fuso} semConexao={Boolean(erro)} />
      )}
    </>
  );
}

function Detalhes({ pedido, fuso, semConexao }: { pedido: PedidoCliente; fuso: string; semConexao: boolean }) {
  const router = useRouter();
  const [repetindo, setRepetindo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const { status, tipo } = pedido;
  const cancelado = status === "cancelado";
  const caminho = etapas(tipo);
  const atual = caminho.indexOf(status);

  // Antes de cancelar, o pedido parou na última etapa registrada.
  const horarioDe = (s: StatusPedido) => [...pedido.eventos].reverse().find((e) => e.status === s)?.em;
  // O copo mostra o item mais montado; pedido só de garrafa mostra a garrafa.
  const opcoesDe = (i: (typeof pedido.itens)[number]) => i.complementos.length + i.adicionais.length;
  const item = [...pedido.itens].filter((i) => i.ilustracao !== "garrafa").sort((a, b) => opcoesDe(b) - opcoesDe(a))[0];
  const camadas = [...(item?.complementos ?? []), ...(item?.adicionais ?? [])].map((l) => ({ id: l.opcaoId, nome: l.nome, cor: l.cor, quantidade: l.quantidade }));
  const forma: Forma = item?.ilustracao === "barca" || item?.ilustracao === "tigela" || item?.ilustracao === "vitamina" ? item.ilustracao : "copo";
  const previsao = (minutos: number) => hora(new Date(Date.parse(pedido.criadoEm) + minutos * 60_000), fuso);

  const repetir = async () => {
    setRepetindo(true);
    setAviso(null);
    try {
      const fora = await pedirDeNovo(pedido.itens);
      if (fora.length === pedido.itens.length) setAviso("Os itens deste pedido não estão disponíveis agora.");
      else router.push("/carrinho");
    } catch (e) {
      setAviso(e instanceof ErroApi ? e.mensagem : "Não foi possível repetir o pedido.");
    }
    setRepetindo(false);
  };

  return (
    <main className="mx-auto max-w-5xl pb-12 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-4 lg:pt-6">
      <div className="lg:sticky lg:top-6">
        {semConexao && (
          <p role="status" className="bg-espuma px-4 py-2 text-center text-sm font-semibold lg:rounded-t-2xl">
            Sem conexão. Mostrando o último andamento recebido.
          </p>
        )}
        <div className={`px-4 pt-4 text-center lg:rounded-2xl ${cancelado ? "bg-[#fdeef1]" : "bg-espuma"}`}>
          {item ? (
            <CopoMontado
              forma={forma}
              camadas={NIVEL[status] >= 0.6 ? camadas : []}
              nivel={NIVEL[status]}
              colher={status === "entregue"}
              escala={0.95}
              className="mx-auto h-52 w-full lg:h-80"
            />
          ) : (
            <Desenho ilustracao="garrafa" className="mx-auto h-52 w-full lg:h-80" />
          )}
          <div aria-live="polite" aria-atomic="true" className="pb-5 pt-2">
            <p className="text-sm font-semibold">Pedido #{pedido.numero}</p>
            <h1 className={`text-3xl leading-tight ${cancelado ? "text-morango" : ""}`}>{ROTULOS_STATUS[status]}</h1>
            <p className="mt-1">{FRASES[status]}</p>
            {cancelado && pedido.motivoCancelamento && <p className="mt-1 font-semibold">Motivo: {pedido.motivoCancelamento}</p>}
            {!statusFinal(status) && pedido.tempo.max > 0 && (
              <p className="mt-2 font-bold">
                Previsão: entre {previsao(pedido.tempo.min)} e {previsao(pedido.tempo.max)}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-0">
        {pedido.doAparelho && status === "recebido" && (
          <div className="pt-4">
            {pedido.waUrl ? (
              <>
                <a href={pedido.waUrl} className="botao botao-principal w-full">
                  Enviar no WhatsApp
                </a>
                <p className="mt-2 text-center text-sm">Se a mensagem ainda não foi enviada, toque no botão.</p>
              </>
            ) : (
              <Alerta tom="aviso">A loja não tem WhatsApp cadastrado. Seu pedido já chegou direto no painel dela.</Alerta>
            )}
          </div>
        )}

        {!cancelado && (
          <section aria-label="Andamento do pedido">
            <ol className="mt-5">
              {caminho.map((etapa, i) => {
                const feita = i <= atual;
                const quando = horarioDe(etapa);
                return (
                  <li key={etapa} className="relative flex gap-3 pb-5 last:pb-0" aria-current={i === atual ? "step" : undefined}>
                    {i < caminho.length - 1 && <span className={`absolute left-[0.6875rem] top-6 h-[calc(100%-1.5rem)] w-0.5 ${i < atual ? "bg-acai" : "bg-[#e4d8ea]"}`} aria-hidden="true" />}
                    <span className={`z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${feita ? "bg-acai text-branco" : "border-2 border-[#bba6c2] bg-branco"} ${i === atual ? "ring-4 ring-banana" : ""}`} aria-hidden="true">
                      {feita && (
                        <svg viewBox="0 0 24 24" className="size-4">
                          <path d="m5 12.500 4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className={`flex-1 ${i === atual ? "text-lg font-bold" : feita ? "font-semibold" : "text-[#76607c]"}`}>
                      {ROTULOS_STATUS[etapa]}
                      <span className="sr-only">{i === atual ? ", etapa atual" : feita ? ", concluída" : ", ainda não"}</span>
                    </span>
                    {feita && quando && <time dateTime={quando} className="tabular-nums">{hora(quando, fuso)}</time>}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {pedido.pix && <Pix pix={pedido.pix} total={pedido.total} />}

        <section className="mt-7 border-t border-[#e4d8ea] pt-5">
          <h2 className="text-2xl">Itens</h2>
          <ul className="divide-y divide-[#e4d8ea]">
            {pedido.itens.map((i, n) => (
              <li key={n} className="flex gap-3 py-3">
                <Miniatura ilustracao={i.ilustracao} cores={coresDoItem(i).length ? coresDoItem(i) : undefined} className="size-14" />
                <span className="min-w-0 flex-1">
                  <strong>
                    {i.quantidade}x {i.nome}, {i.tamanho}
                  </strong>
                  <span className="block text-sm text-acai">{resumoOpcoes(i)}</span>
                  {i.observacao && <span className="block text-sm">Obs.: {i.observacao}</span>}
                </span>
                <span className="shrink-0 tabular-nums">{formatarDinheiro(i.total)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-[#e4d8ea] pt-3">
            <Linha rotulo="Subtotal" valor={formatarDinheiro(pedido.subtotal)} />
            {pedido.desconto > 0 && <Linha rotulo={`Desconto (${pedido.cupom})`} valor={`- ${formatarDinheiro(pedido.desconto)}`} />}
            {tipo === "entrega" && <Linha rotulo="Taxa de entrega" valor={formatarDinheiro(pedido.taxa)} />}
            <div className="flex justify-between text-xl font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatarDinheiro(pedido.total)}</dd>
            </div>
          </dl>
          <p className="mt-3">
            Pagamento: {ROTULOS_PAGAMENTO[pedido.pagamento]}
            {pedido.pagamento === "dinheiro" && (pedido.trocoPara ? `, troco para ${formatarDinheiro(pedido.trocoPara)}` : ", sem troco")}
          </p>
          {tipo === "retirada" ? (
            <p>Retirada no balcão{pedido.loja.endereco && `: ${pedido.loja.endereco}`}</p>
          ) : (
            pedido.endereco && (
              <p>
                Entrega: {pedido.endereco.rua}, {pedido.endereco.numero}, {pedido.endereco.bairro}
                {pedido.endereco.complemento && `, ${pedido.endereco.complemento}`}
              </p>
            )
          )}
          {pedido.telefone && (
            <p>
              {pedido.nome}, {formatarTelefone(pedido.telefone)}
            </p>
          )}
          {pedido.observacao && <p>Observação: {pedido.observacao}</p>}
          <p className="text-sm text-acai">Feito em {dataHora(pedido.criadoEm, fuso)}</p>
        </section>

        <div className="mt-6 space-y-2">
          {aviso && <Alerta>{aviso}</Alerta>}
          <button type="button" className={`botao w-full ${statusFinal(status) ? "botao-principal" : "botao-contorno"}`} onClick={repetir} disabled={repetindo}>
            {repetindo ? "Montando o carrinho" : "Pedir de novo"}
          </button>
          {pedido.loja.whatsapp && !(pedido.doAparelho && status === "recebido") && (
            <a className="botao botao-contorno w-full" href={`https://wa.me/${pedido.loja.whatsapp}?text=${encodeURIComponent(`Olá! É sobre o pedido #${pedido.numero}.`)}`}>
              Falar com a loja
            </a>
          )}
        </div>
      </div>
    </main>
  );
}

function Pix({ pix, total }: { pix: NonNullable<PedidoCliente["pix"]>; total: number }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<"sim" | "falhou" | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    QRCode.toDataURL(pix.copiaECola, { margin: 2, width: 440, color: { dark: "#3D1240", light: "#FFFFFF" } }).then(setQr, () => setQr(null));
  }, [pix.copiaECola]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(pix.copiaECola);
      setCopiado("sim");
    } catch {
      campo.current?.select();
      setCopiado("falhou");
    }
  };

  return (
    <section className="mt-7 rounded-2xl bg-espuma p-4 text-center">
      <h2 className="text-2xl">Pague com Pix</h2>
      <p>
        {formatarDinheiro(total)} para {pix.nome}
      </p>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qr} alt="QR Code do Pix" width={220} height={220} className="mx-auto mt-3 rounded-xl" />
      ) : (
        <div className="mx-auto mt-3 size-[220px] rounded-xl bg-branco" />
      )}
      <label htmlFor="pix" className="mt-3 block text-left text-sm font-semibold">
        Pix copia e cola
      </label>
      <textarea id="pix" ref={campo} readOnly rows={3} value={pix.copiaECola} className="campo mt-1 resize-none break-all !text-base" />
      <button type="button" className="botao botao-principal mt-2 w-full" onClick={copiar}>
        Copiar código Pix
      </button>
      <p role="status" className="mt-2 text-sm font-semibold">
        {copiado === "sim" ? "Código copiado." : copiado === "falhou" ? "Selecione o texto acima e copie." : "A loja confere o pagamento no banco dela."}
      </p>
    </section>
  );
}
