"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, ErroApi } from "@/lib/api";
import { formatarDinheiro, lerDinheiro } from "@/lib/dinheiro";
import { calcularTotais } from "@/lib/preco";
import { formatarTelefone } from "@/lib/telefone";
import type { DadosEndereco, Loja, NovoPedido, Pagamento, PedidoCriado, TipoEntrega } from "@/lib/tipos";
import { ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { acoes, novaChave, useCarrinhoRevisado } from "./carrinho";
import { Linha } from "./Carrinho";
import { useCupom, useEu, useLoja } from "./dados";
import { resumoOpcoes } from "./formato";
import { CamposIdentificacao, entrar, errosIdentificacao } from "./Identificacao";
import { guardarEnvio } from "./envio";
import { Alerta, AreaTexto, Campo, Carregando, Topo, Vazio } from "./ui";

const ENDERECO_VAZIO: DadosEndereco = { rua: "", numero: "", bairro: "", bairroId: null, complemento: "", referencia: "" };
const TENTATIVA = "rodrigo-acai:tentativa";

/** Uma chave por tentativa de compra: repetida em nova tentativa, trocada só se o conteúdo mudar. */
function chaveDaTentativa(conteudo: string, memoria: { current: { conteudo: string; chave: string } | null }) {
  try {
    memoria.current ??= JSON.parse(sessionStorage.getItem(TENTATIVA) ?? "null");
  } catch {}
  if (memoria.current?.conteudo !== conteudo) memoria.current = { conteudo, chave: novaChave() };
  try {
    sessionStorage.setItem(TENTATIVA, JSON.stringify(memoria.current));
  } catch {}
  return memoria.current.chave;
}

export function FinalizarTela({ inicial }: { inicial: Loja }) {
  const router = useRouter();
  const [loja, recarregarLoja] = useLoja(inicial);
  const { pronto, linhas, subtotal, cupom: codigo, problema, avisos } = useCarrinhoRevisado(loja);
  const cupom = useCupom(codigo, subtotal);
  const { eu, setEu, erro: erroEu, recarregar: recarregarEu } = useEu();

  const [identificacao, setIdentificacao] = useState({ nome: "", telefone: "" });
  const [tipoEscolhido, setTipo] = useState<TipoEntrega | null>(null);
  const [enderecoEscolhido, setEnderecoId] = useState<number | "novo" | null>(null);
  const [endereco, setEndereco] = useState<DadosEndereco>(ENDERECO_VAZIO);
  const [pagamentoEscolhido, setPagamento] = useState<Pagamento | null>(null);
  const [troco, setTroco] = useState("");
  const [semTroco, setSemTroco] = useState(false);
  const [observacao, setObservacao] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const tentativa = useRef<{ conteudo: string; chave: string } | null>(null);
  const formulario = useRef<HTMLFormElement>(null);

  const tipos: TipoEntrega[] = [...(loja.aceitaEntrega ? ["entrega" as const] : []), ...(loja.aceitaRetirada ? ["retirada" as const] : [])];
  const tipo = tipoEscolhido && tipos.includes(tipoEscolhido) ? tipoEscolhido : (tipos[0] ?? "retirada");
  const pagamento = pagamentoEscolhido && loja.pagamentos.includes(pagamentoEscolhido) ? pagamentoEscolhido : null;
  const salvos = eu?.enderecos ?? [];
  const enderecoId = enderecoEscolhido === "novo" ? "novo" : salvos.some((e) => e.id === enderecoEscolhido) ? enderecoEscolhido : (salvos[0]?.id ?? "novo");
  const porBairro = loja.taxaModo === "bairro";
  const salvo = salvos.find((e) => e.id === enderecoId);
  const bairroId = salvo ? salvo.bairroId : endereco.bairroId;
  const bairro = loja.bairros.find((b) => b.id === bairroId);
  const taxa = tipo === "retirada" ? 0 : porBairro ? (bairro?.taxa ?? null) : loja.taxaFixa;
  const totais = calcularTotais(subtotal, cupom.cupom?.desconto ?? 0, taxa ?? 0);
  const falta = loja.pedidoMinimo - subtotal;

  if (enviado) {
    return (
      <>
        <Topo />
        <p role="status" className="px-4 py-16 text-center text-lg font-semibold">
          Pedido enviado. Abrindo o acompanhamento.
        </p>
      </>
    );
  }

  const focarErro = () =>
    requestAnimationFrame(() => {
      const alvo = formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-erro="true"] input, [role="alert"]');
      alvo?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (alvo?.matches("input, select")) alvo.focus({ preventScroll: true });
    });

  const continuar = async () => {
    const problemas = errosIdentificacao(identificacao);
    setErros(problemas);
    setFalha(null);
    if (Object.keys(problemas).length) return focarErro();
    setEntrando(true);
    try {
      setEu(await entrar(identificacao));
    } catch (e) {
      setFalha(e instanceof ErroApi ? e.mensagem : "Algo deu errado. Tente de novo.");
    } finally {
      setEntrando(false);
    }
  };

  const validar = (trocoPara: number | null) => {
    const problemas: Record<string, string> = eu?.cliente ? {} : errosIdentificacao(identificacao);
    if (tipo === "entrega" && enderecoId === "novo") {
      if (!endereco.rua.trim()) problemas.rua = "Informe a rua.";
      if (!endereco.numero.trim()) problemas.numero = "Informe o número, ou s/n.";
      if (porBairro && !endereco.bairroId) problemas.bairroId = "Escolha o bairro.";
      if (!porBairro && !endereco.bairro.trim()) problemas.bairro = "Informe o bairro.";
    }
    if (tipo === "entrega" && salvo && porBairro && !bairro) problemas.enderecoId = "Este bairro não está mais na lista. Informe um endereço novo.";
    if (!pagamento) problemas.pagamento = "Escolha como vai pagar.";
    if (pagamento === "dinheiro" && !semTroco) {
      if (trocoPara === null) problemas.trocoPara = "Diga para quanto precisa de troco, ou marque que não precisa.";
      else if (trocoPara < totais.total) problemas.trocoPara = `O valor precisa ser de pelo menos ${formatarDinheiro(totais.total)}.`;
    }
    return problemas;
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const trocoPara = pagamento === "dinheiro" && !semTroco ? lerDinheiro(troco) : null;
    const problemas = validar(trocoPara);
    setErros(problemas);
    setFalha(null);
    if (Object.keys(problemas).length || !pagamento) return focarErro();

    setEnviando(true);
    try {
      let cliente = eu;
      if (!cliente?.cliente) {
        cliente = await entrar(identificacao);
        setEu(cliente);
      }
      const conteudo: Omit<NovoPedido, "chave" | "totalEsperado"> = {
        itens: linhas.map((l) => l.item),
        tipo,
        ...(tipo === "entrega"
          ? enderecoId !== "novo" && enderecoId !== null
            ? { enderecoId }
            : { endereco }
          : {}),
        pagamento,
        trocoPara,
        cupom: cupom.cupom ? codigo : null,
        observacao: observacao.trim(),
      };
      const chave = chaveDaTentativa(JSON.stringify(conteudo), tentativa);
      const criado = await api<PedidoCriado>("/api/pedidos", { corpo: { ...conteudo, chave, totalEsperado: totais.total } });
      try {
        sessionStorage.removeItem(TENTATIVA);
      } catch {}
      if (criado.waUrl) guardarEnvio(criado.token, criado.waUrl);
      setEnviado(true);
      router.replace(`/pedido/${criado.token}`);
      acoes.limpar();
    } catch (erro) {
      await tratar(erro);
      setEnviando(false);
      focarErro();
    }
  };

  const tratar = async (erro: unknown) => {
    if (!(erro instanceof ErroApi)) {
      setFalha("Algo deu errado. Tente de novo.");
      return;
    }
    let mensagem = erro.mensagem;
    const campos: Record<string, string> = {};
    for (const [campo, texto] of Object.entries(erro.campos ?? {})) campos[campo.replace(/^endereco\./, "")] = texto;
    switch (erro.codigo) {
      case "total_mudou": {
        const novo = Number(erro.campos?.total);
        await recarregarLoja().catch(() => {});
        cupom.conferir();
        mensagem = `O total mudou de ${formatarDinheiro(totais.total)} para ${formatarDinheiro(novo)}. Confira o resumo e toque em enviar de novo para confirmar.`;
        break;
      }
      case "troco_insuficiente":
        campos.trocoPara = erro.mensagem;
        break;
      case "endereco_invalido":
        await recarregarEu();
        setEnderecoId("novo");
        break;
      case "cupom_invalido":
        cupom.conferir();
        mensagem = `${erro.mensagem} Tire o cupom no carrinho ou confira o código.`;
        break;
      case "nao_autorizado":
        setEu({ cliente: null, enderecos: [] });
        mensagem = "Confirme seu telefone e nome e envie de novo.";
        break;
      case "loja_fechada":
      case "tipo_indisponivel":
      case "pagamento_indisponivel":
      case "item_indisponivel":
      case "bairro_invalido":
      case "pedido_minimo":
        await recarregarLoja().catch(() => {});
        break;
      case "sem_conexao":
        mensagem = "Sem conexão. O que você preencheu está aqui: toque em enviar quando a internet voltar.";
        break;
    }
    setErros(campos);
    setFalha(mensagem);
  };

  let conteudo: ReactNode;
  if (!pronto || (!eu && !erroEu)) conteudo = <Carregando texto="Carregando o pedido" />;
  else if (!eu) {
    conteudo = (
      <Vazio titulo="Não deu para carregar" texto={erroEu ?? ""}>
        <button type="button" className="botao botao-principal" onClick={recarregarEu}>
          Tentar de novo
        </button>
      </Vazio>
    );
  } else if (linhas.length === 0) {
    conteudo = (
      <Vazio titulo="Carrinho vazio" texto="Adicione algum item antes de finalizar.">
        <Link href="/" className="botao botao-principal">
          Ver o cardápio
        </Link>
      </Vazio>
    );
  } else {
    const bloqueio = !loja.aberta
      ? loja.motivoFechada === "pausada"
        ? loja.mensagemPausa || "A loja pausou os pedidos por enquanto."
        : `A loja está fechada${loja.proximaAberturaTexto ? `. Abre ${loja.proximaAberturaTexto}` : ""}. Seu carrinho fica guardado.`
      : tipos.length === 0
        ? "A loja não está recebendo pedidos agora."
        : problema
          ? `${problema} Ajuste o item no carrinho.`
          : falta > 0
            ? `Faltam ${formatarDinheiro(falta)} para o pedido mínimo.`
            : null;
    const campoEndereco = (campo: keyof DadosEndereco) => ({
      name: campo,
      value: String(endereco[campo] ?? ""),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEndereco({ ...endereco, [campo]: e.target.value }),
      erro: erros[campo],
    });

    conteudo = (
      <form ref={formulario} noValidate onSubmit={enviar} className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
        <div className="divide-y divide-[#e4d8ea]">
          <Secao titulo="Quem vai receber">
            {eu.cliente ? (
              <p className="flex flex-wrap items-center justify-between gap-x-4">
                <span>
                  <strong>{eu.cliente.nome}</strong>
                  <br />
                  {formatarTelefone(eu.cliente.telefone)}
                </span>
                <Link href="/conta" className="botao-texto">
                  Alterar
                </Link>
              </p>
            ) : (
              <>
                <CamposIdentificacao dados={identificacao} aoMudar={setIdentificacao} erros={erros} />
                <p className="mt-2 text-sm text-acai">Sem senha. Já pediu neste aparelho? Continue para ver seus endereços.</p>
                <button type="button" className="botao botao-contorno mt-2" onClick={continuar} disabled={entrando}>
                  {entrando ? "Entrando" : "Continuar"}
                </button>
              </>
            )}
          </Secao>

          <Secao titulo="Como receber">
            <div className="grid grid-cols-2 gap-2">
              {tipos.map((t) => (
                <label key={t} className="escolha">
                  <input type="radio" name="tipo" checked={tipo === t} onChange={() => setTipo(t)} />
                  <span className="font-bold">{t === "entrega" ? "Entrega" : "Retirada"}</span>
                  <span className="text-sm text-acai">
                    {t === "entrega" ? `${loja.tempoEntrega.min} a ${loja.tempoEntrega.max} min` : `${loja.tempoRetirada.min} a ${loja.tempoRetirada.max} min`}
                  </span>
                </label>
              ))}
            </div>
            {tipo === "retirada" && loja.endereco && <p className="mt-3">Retire em: {loja.endereco}</p>}
          </Secao>

          {tipo === "entrega" && (
            <Secao titulo="Endereço" erro={erros.enderecoId}>
              {salvos.length > 0 && (
                <div className="mb-3 space-y-2">
                  {salvos.map((s) => (
                    <label key={s.id} className="escolha">
                      <input type="radio" name="endereco" checked={enderecoId === s.id} onChange={() => setEnderecoId(s.id)} />
                      <span className="font-bold">
                        {s.rua}, {s.numero}
                      </span>
                      <span className="text-sm">{[s.bairro, s.complemento, s.referencia].filter(Boolean).join(", ")}</span>
                    </label>
                  ))}
                  <label className="escolha">
                    <input type="radio" name="endereco" checked={enderecoId === "novo"} onChange={() => setEnderecoId("novo")} />
                    <span className="font-bold">Outro endereço</span>
                  </label>
                </div>
              )}
              {enderecoId === "novo" && (
                <div className="grid grid-cols-6 gap-3">
                  <Campo rotulo="Rua" className="col-span-6" autoComplete="address-line1" maxLength={120} {...campoEndereco("rua")} />
                  <Campo rotulo="Número" className="col-span-2" maxLength={20} {...campoEndereco("numero")} />
                  <Campo rotulo="Complemento" className="col-span-4" placeholder="Opcional" autoComplete="address-line2" maxLength={80} {...campoEndereco("complemento")} />
                  {porBairro ? (
                    <div className="col-span-6">
                      <label htmlFor="bairro" className="mb-1 block font-semibold">
                        Bairro
                      </label>
                      <select
                        id="bairro"
                        className="campo"
                        aria-invalid={erros.bairroId ? true : undefined}
                        value={endereco.bairroId ?? ""}
                        onChange={(e) => {
                          const escolhido = loja.bairros.find((b) => b.id === Number(e.target.value));
                          setEndereco({ ...endereco, bairroId: escolhido?.id ?? null, bairro: escolhido?.nome ?? "" });
                        }}
                      >
                        <option value="">Escolha o bairro</option>
                        {loja.bairros.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.nome}, taxa {formatarDinheiro(b.taxa)}
                          </option>
                        ))}
                      </select>
                      {erros.bairroId && <p className="mt-1 text-sm font-semibold text-morango">{erros.bairroId}</p>}
                    </div>
                  ) : (
                    <Campo rotulo="Bairro" className="col-span-6" autoComplete="address-level3" maxLength={80} {...campoEndereco("bairro")} />
                  )}
                  <Campo rotulo="Ponto de referência" className="col-span-6" placeholder="Opcional" maxLength={120} {...campoEndereco("referencia")} />
                </div>
              )}
            </Secao>
          )}

          <Secao titulo="Pagamento" erro={erros.pagamento}>
            <p className="mb-2 text-sm text-acai">Você paga na {tipo === "entrega" ? "entrega" : "retirada"}. No Pix, o código aparece depois de enviar.</p>
            <div className="grid grid-cols-2 gap-2" data-erro={erros.pagamento ? "true" : undefined}>
              {loja.pagamentos.map((p) => (
                <label key={p} className="escolha">
                  <input type="radio" name="pagamento" checked={pagamento === p} onChange={() => setPagamento(p)} />
                  <span className="font-bold leading-tight">{ROTULOS_PAGAMENTO[p]}</span>
                </label>
              ))}
            </div>
            {pagamento === "dinheiro" && (
              <div className="mt-3">
                {!semTroco && (
                  <Campo
                    rotulo="Troco para quanto?"
                    name="troco"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="R$ 50,00"
                    value={troco}
                    onChange={(e) => setTroco(e.target.value.replace(/[^\d,.]/g, ""))}
                    erro={erros.trocoPara}
                  />
                )}
                <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 accent-acai" checked={semTroco} onChange={(e) => setSemTroco(e.target.checked)} />
                  Não preciso de troco
                </label>
              </div>
            )}
          </Secao>

          <Secao titulo="Observação do pedido">
            <AreaTexto rotulo="Recado para a loja (opcional)" maxLength={300} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
          </Secao>
        </div>

        <div className="mt-2 rounded-2xl bg-espuma p-4 lg:sticky lg:top-4 lg:mt-6">
          <h2 className="text-2xl">Resumo</h2>
          {avisos.map((a) => (
            <p key={a} role="status" className="mt-2 font-semibold text-morango">
              {a}
            </p>
          ))}
          <ul className="mt-2 space-y-2">
            {linhas.map((l) => (
              <li key={l.chave} className="flex justify-between gap-3">
                <span className="min-w-0">
                  <strong>
                    {l.item.quantidade}x {l.produto.nome}
                  </strong>
                  <span className="block text-sm text-acai">
                    {[l.produto.tamanhos.length > 1 ? l.calculado.tamanho : "", resumoOpcoes(l.calculado)].filter(Boolean).join(": ")}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formatarDinheiro(l.calculado.total)}</span>
              </li>
            ))}
          </ul>
          <p>
            <Link href="/carrinho" className="botao-texto">
              Editar carrinho ou cupom
            </Link>
          </p>
          {cupom.erro && <p className="mb-2 font-semibold text-morango">{cupom.erro}</p>}
          <dl className="space-y-1 border-t border-[#d9c8de] pt-3">
            <Linha rotulo="Subtotal" valor={formatarDinheiro(subtotal)} />
            {totais.desconto > 0 && <Linha rotulo={`Desconto (${codigo})`} valor={`- ${formatarDinheiro(totais.desconto)}`} />}
            {tipo === "entrega" && <Linha rotulo="Taxa de entrega" valor={taxa === null ? "escolha o bairro" : formatarDinheiro(taxa)} />}
            <div className="flex justify-between gap-3 text-xl font-bold" aria-live="polite">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatarDinheiro(totais.total)}</dd>
            </div>
          </dl>
          <div className="mt-4 space-y-3">
            {bloqueio && <Alerta tom="aviso">{bloqueio}</Alerta>}
            {falha && <Alerta>{falha}</Alerta>}
            <button type="submit" className="botao botao-principal w-full" disabled={Boolean(bloqueio) || enviando || cupom.carregando}>
              {enviando ? "Enviando" : loja.whatsapp ? "Enviar pedido pelo WhatsApp" : "Enviar pedido"}
            </button>
            {!loja.whatsapp && <p className="text-sm">O pedido chega direto no painel da loja.</p>}
          </div>
        </div>
      </form>
    );
  }

  return (
    <>
      <Topo voltar="/carrinho" rotuloVoltar="Carrinho" />
      <main className="mx-auto max-w-5xl px-4 pb-10 pt-6">
        <h1 className="text-3xl">Finalizar pedido</h1>
        {conteudo}
      </main>
    </>
  );
}

function Secao({ titulo, erro, children }: { titulo: string; erro?: string; children: ReactNode }) {
  return (
    <section className="py-5">
      <h2 className="mb-3 text-xl">{titulo}</h2>
      {children}
      {erro && (
        <p role="alert" className="mt-2 font-semibold text-morango">
          {erro}
        </p>
      )}
    </section>
  );
}
