"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { formatarDinheiro } from "@/lib/dinheiro";
import { calcularItem, QUANTIDADE_MAXIMA, validarItem } from "@/lib/preco";
import type { Grupo, ItemCarrinho, Loja, OpcaoEscolhida, Produto, Tamanho } from "@/lib/tipos";
import { camadasDaReceita, type Camada } from "./camadas";
import { acoes, produtosDaLoja, useCarrinho } from "./carrinho";
import { CopoMontado, type Forma } from "./CopoMontado";
import { BotaoFechar, Folha } from "./Folha";
import { fecharProduto } from "./folhaProduto";
import { plural } from "./formato";
import { Alerta, AreaTexto, Passo } from "./ui";

/** Abre a folha indicada no endereço, se houver. */
export function FolhaDoEndereco({ loja }: { loja: Loja }) {
  const busca = useSearchParams();
  const carrinho = useCarrinho();
  const produto = produtosDaLoja(loja).get(Number(busca.get("produto")));
  const chave = busca.get("editar");
  if (!produto || !carrinho) return null;
  const linha = carrinho.linhas.find((l) => l.chave === chave);
  return <FolhaProduto key={`${produto.id}:${chave}`} loja={loja} produto={produto} inicial={linha?.item} chave={linha?.chave} />;
}

const tamanhoInicial = (produto: Produto) => produto.tamanhos.find((t) => t.disponivel) ?? produto.tamanhos[0];

function formaDe(produto: Produto): Forma {
  return produto.ilustracao === "garrafa" ? "copo" : produto.ilustracao;
}

function FolhaProduto({ loja, produto, inicial, chave }: { loja: Loja; produto: Produto; inicial?: ItemCarrinho; chave?: string }) {
  const [tamanhoId, setTamanhoId] = useState(inicial?.tamanhoId ?? tamanhoInicial(produto).id);
  // Na ordem em que foram escolhidas: é a ordem das camadas no copo.
  const [escolhas, setEscolhas] = useState<OpcaoEscolhida[]>(() => {
    const disponiveis = new Set(produto.grupos.flatMap((g) => g.opcoes.filter((o) => o.disponivel).map((o) => o.id)));
    return (inicial?.opcoes ?? []).filter((o) => disponiveis.has(o.opcaoId));
  });
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [quantidade, setQuantidade] = useState(inicial?.quantidade ?? 1);
  const [erro, setErro] = useState<string | null>(null);

  const item: ItemCarrinho = { produtoId: produto.id, tamanhoId, quantidade, opcoes: escolhas, observacao: observacao.trim() || undefined };
  const calculado = calcularItem(produto, item);
  const tamanho = produto.tamanhos.find((t) => t.id === tamanhoId) ?? tamanhoInicial(produto);

  const linhas = new Map([...calculado.complementos, ...calculado.adicionais].map((l) => [l.opcaoId, l]));
  const usados = calculado.complementos.reduce((s, l) => s + l.gratis, 0);
  const temComplementos = produto.grupos.some((g) => g.tipo === "complemento");

  const opcoes = useMemo(() => new Map(produto.grupos.flatMap((g) => g.opcoes.map((o) => [o.id, o] as const))), [produto]);
  const receita = useMemo(() => (temComplementos ? [] : camadasDaReceita(produto.descricao)), [produto, temComplementos]);
  const camadas: Camada[] = [
    ...receita,
    ...escolhas.flatMap((e) => {
      const opcao = opcoes.get(e.opcaoId);
      return opcao ? [{ id: opcao.id, nome: opcao.nome, cor: opcao.cor, quantidade: e.quantidade }] : [];
    }),
  ];

  const posicao = produto.tamanhos.findIndex((t) => t.id === tamanhoId);
  const escala = produto.tamanhos.length > 1 ? 0.78 + (0.22 * Math.max(posicao, 0)) / (produto.tamanhos.length - 1) : 0.96;

  const mudar = (opcaoId: number, valor: number) => {
    setErro(null);
    setEscolhas((antes) => {
      if (valor <= 0) return antes.filter((e) => e.opcaoId !== opcaoId);
      return antes.some((e) => e.opcaoId === opcaoId)
        ? antes.map((e) => (e.opcaoId === opcaoId ? { ...e, quantidade: valor } : e))
        : [...antes, { opcaoId, quantidade: valor }];
    });
  };

  const confirmar = () => {
    const problema = validarItem(produto, item);
    if (problema) {
      setErro(problema);
      const falta = produto.grupos.find((g) => totalDoGrupo(g, escolhas) < g.minimo);
      if (falta) document.getElementById(`grupo-${falta.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    acoes.salvar(item, produto.nome, calculado.precoUnitario, chave);
    fecharProduto();
  };

  const mostraCopo = produto.grupos.length > 0 || produto.ilustracao !== "garrafa";

  return (
    <Folha rotulo={produto.nome} aoFechar={fecharProduto} className="folha-larga">
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative shrink-0 bg-espuma md:flex md:w-[44%] md:items-center md:justify-center">
          <BotaoFechar aoFechar={fecharProduto} className="absolute right-3 top-3 z-10 !bg-branco" />
          {produto.imagemUrl && produto.grupos.length === 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={produto.imagemUrl} alt="" className="h-[min(30dvh,260px)] w-full object-cover md:h-full" />
          ) : mostraCopo ? (
            <CopoMontado
              forma={formaDe(produto)}
              camadas={camadas}
              escala={escala}
              className="mx-auto h-[clamp(170px,30dvh,270px)] w-full py-2 md:h-full md:max-h-[34rem] md:px-6"
            />
          ) : (
            <CopoMontado camadas={[]} escala={0.8} colher={false} className="mx-auto h-[min(24dvh,220px)] w-full py-2 md:h-full md:max-h-[28rem]" />
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-4 md:px-6">
            <h2 className="text-3xl leading-tight md:pr-14">{produto.nome}</h2>
            {produto.descricao && <p className="mt-1 text-acai">{produto.descricao}</p>}

            {produto.tamanhos.length > 1 && (
              <fieldset className="mt-5">
                <legend className="mb-2 font-titulo text-xl font-extrabold">Tamanho</legend>
                <div className="grid grid-cols-3 gap-2">
                  {produto.tamanhos.map((t) => (
                    <OpcaoTamanho key={t.id} tamanho={t} marcado={t.id === tamanhoId} aoMarcar={() => setTamanhoId(t.id)} />
                  ))}
                </div>
              </fieldset>
            )}
            {produto.tamanhos.length === 1 && tamanho.gratis > 0 && (
              <p className="mt-3 font-semibold">{plural(tamanho.gratis, "complemento incluso", "complementos inclusos")} no preço.</p>
            )}

            {produto.grupos.map((grupo) => (
              <GrupoOpcoes
                key={grupo.id}
                grupo={grupo}
                total={totalDoGrupo(grupo, escolhas)}
                escolhas={escolhas}
                precoDe={(id) => linhas.get(id)}
                gratisDoTamanho={grupo.tipo === "complemento" ? tamanho.gratis : 0}
                usados={usados}
                aoMudar={mudar}
              />
            ))}

            <div className="mt-6">
              <AreaTexto
                rotulo="Alguma observação?"
                placeholder="Ex.: pouco leite condensado"
                maxLength={200}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-[#e4d8ea] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
            {erro && (
              <div className="mb-2">
                <Alerta>{erro}</Alerta>
              </div>
            )}
            {!loja.aberta && <p className="mb-2 text-sm font-semibold text-morango">Loja fechada agora. O envio fica liberado quando abrir.</p>}
            <div className="flex items-center gap-3">
              <Passo valor={quantidade} nome="quantidade" minimo={1} maximo={QUANTIDADE_MAXIMA} aoMudar={setQuantidade} />
              <button type="button" className="botao botao-principal min-w-0 flex-1 !px-4" disabled={!produto.disponivel} onClick={confirmar}>
                {!produto.disponivel ? (
                  "Esgotado"
                ) : (
                  <>
                    <span>{chave ? "Salvar" : "Adicionar"}</span>
                    <span className="tabular-nums">{formatarDinheiro(calculado.total)}</span>
                  </>
                )}
              </button>
            </div>
            <p className="sr-only" aria-live="polite">
              Total do item: {formatarDinheiro(calculado.total)}
            </p>
          </div>
        </div>
      </div>
    </Folha>
  );
}

const totalDoGrupo = (grupo: Grupo, escolhas: OpcaoEscolhida[]) =>
  escolhas.filter((e) => grupo.opcoes.some((o) => o.id === e.opcaoId)).reduce((s, e) => s + e.quantidade, 0);

function OpcaoTamanho({ tamanho, marcado, aoMarcar }: { tamanho: Tamanho; marcado: boolean; aoMarcar: () => void }) {
  return (
    <label className={`escolha items-center !px-1.5 text-center ${tamanho.disponivel ? "" : "opacity-50"}`}>
      <input type="radio" name="tamanho" checked={marcado} disabled={!tamanho.disponivel} onChange={aoMarcar} />
      <span className="font-bold">{tamanho.nome}</span>
      <span className="tabular-nums">{formatarDinheiro(tamanho.preco)}</span>
      {!tamanho.disponivel ? (
        <span className="text-sm">Esgotado</span>
      ) : (
        tamanho.gratis > 0 && <span className="text-sm text-acai">{tamanho.gratis} grátis</span>
      )}
    </label>
  );
}

function GrupoOpcoes({
  grupo,
  total,
  escolhas,
  precoDe,
  gratisDoTamanho,
  usados,
  aoMudar,
}: {
  grupo: Grupo;
  total: number;
  escolhas: OpcaoEscolhida[];
  precoDe: (opcaoId: number) => { preco: number; gratis: number } | undefined;
  gratisDoTamanho: number;
  usados: number;
  aoMudar: (opcaoId: number, valor: number) => void;
}) {
  const regra =
    grupo.minimo > 0
      ? grupo.minimo === grupo.maximo
        ? `Escolha ${grupo.minimo}`
        : `Escolha de ${grupo.minimo} a ${grupo.maximo}`
      : `Escolha até ${grupo.maximo}`;
  const cheio = total >= grupo.maximo;
  return (
    <section id={`grupo-${grupo.id}`} aria-labelledby={`titulo-${grupo.id}`} className="mt-6 scroll-mt-2">
      <div className="sticky -top-4 z-10 -mx-4 border-b border-[#e4d8ea] bg-branco px-4 py-2 md:-mx-6 md:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id={`titulo-${grupo.id}`} className="text-xl">
            {grupo.nome}
          </h3>
          {gratisDoTamanho > 0 && (
            <p className="rounded-full bg-espuma px-3 py-1 text-sm font-bold text-acai" aria-live="polite">
              {usados} de {gratisDoTamanho} grátis {usados === 1 ? "usado" : "usados"}
            </p>
          )}
        </div>
        <p className="text-sm">
          {regra}
          {grupo.minimo > 0 && total < grupo.minimo && <strong className="ml-2 text-morango">Obrigatório</strong>}
          {cheio && <strong className="ml-2 text-acai">Limite atingido</strong>}
        </p>
      </div>
      <ul className="divide-y divide-[#e4d8ea]">
        {grupo.opcoes.map((opcao) => {
          const quantidade = escolhas.find((e) => e.opcaoId === opcao.id)?.quantidade ?? 0;
          const linha = precoDe(opcao.id);
          const incluso = linha ? linha.preco === 0 && linha.gratis > 0 : gratisDoTamanho > usados;
          const valor = linha ? linha.preco : opcao.preco;
          return (
            <li key={opcao.id} className={`flex min-h-14 items-center gap-3 py-1 ${opcao.disponivel ? "" : "opacity-50"}`}>
              <span className="size-5 shrink-0 rounded-full border border-polpa/30" style={{ background: opcao.cor }} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className={`block leading-snug ${quantidade > 0 ? "font-bold" : ""}`}>{opcao.nome}</span>
                <span className="block text-sm tabular-nums text-acai">
                  {!opcao.disponivel ? "Acabou" : incluso ? "grátis" : valor > 0 ? `+ ${formatarDinheiro(valor)}` : "sem custo"}
                  {linha && linha.gratis > 0 && linha.preco > 0 && ` (${linha.gratis} grátis)`}
                </span>
              </span>
              {opcao.disponivel && (
                <Passo
                  compacto
                  valor={quantidade}
                  nome={opcao.nome}
                  maximo={Math.min(grupo.maxPorOpcao, quantidade + Math.max(grupo.maximo - total, 0))}
                  aoMudar={(v) => aoMudar(opcao.id, v)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
