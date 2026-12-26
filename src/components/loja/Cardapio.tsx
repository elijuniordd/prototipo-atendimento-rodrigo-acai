"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Logotipo } from "@/components/marca/Logotipo";
import { api } from "@/lib/api";
import { formatarDinheiro } from "@/lib/dinheiro";
import { ROTULOS_STATUS, statusFinal } from "@/lib/status";
import type { Eu, Loja, PedidoNaLista, Produto } from "@/lib/tipos";
import { camadasDaReceita } from "./camadas";
import { useCarrinhoRevisado } from "./carrinho";
import { CopoMontado } from "./CopoMontado";
import { useLoja } from "./dados";
import { BotaoFechar, Folha } from "./Folha";
import { FolhaDoEndereco } from "./FolhaProduto";
import { abrirProduto } from "./folhaProduto";
import { plural, resumoOpcoes } from "./formato";
import { Miniatura, Passo } from "./ui";
import { acoes } from "./carrinho";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function Cardapio({ inicial }: { inicial: Loja }) {
  const [loja] = useLoja(inicial);
  const [busca, setBusca] = useState("");
  const [informacoes, setInformacoes] = useState(false);

  const categorias = useMemo(() => {
    const termo = semAcento(busca.trim());
    if (!termo) return loja.categorias;
    return loja.categorias
      .map((c) => ({ ...c, produtos: c.produtos.filter((p) => semAcento(`${p.nome} ${p.descricao}`).includes(termo)) }))
      .filter((c) => c.produtos.length > 0);
  }, [loja, busca]);

  return (
    <div className="pb-28 lg:pb-12">
      <CabecalhoLoja loja={loja} aoAbrirInformacoes={() => setInformacoes(true)} />
      <PedidoEmAndamento />

      <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[11rem_minmax(0,1fr)_20rem] lg:gap-8 lg:px-6">
        <Categorias categorias={categorias} busca={busca} aoBuscar={setBusca} />
        <main className="min-w-0 px-4 lg:px-0">
          <h1 className="sr-only">Cardápio de {loja.nome}</h1>
          <div className="hidden pt-5 lg:block">
            <Busca valor={busca} aoMudar={setBusca} />
          </div>
          {categorias.length === 0 && (
            <div className="py-10 text-center" role="status">
              <p className="text-lg font-semibold">
                {busca ? `Nada encontrado para "${busca}".` : "O cardápio está sendo atualizado. Volte daqui a pouco."}
              </p>
              {busca && (
                <button type="button" className="botao-texto mt-2" onClick={() => setBusca("")}>
                  Ver o cardápio inteiro
                </button>
              )}
            </div>
          )}
          {categorias.map((categoria) => (
            <section key={categoria.id} id={`categoria-${categoria.id}`} data-categoria={categoria.id} aria-labelledby={`t-${categoria.id}`} className="scroll-mt-32 pt-7 lg:scroll-mt-4">
              <h2 id={`t-${categoria.id}`} className="text-2xl">
                {categoria.nome}
              </h2>
              <ul className="divide-y divide-[#e4d8ea]">
                {categoria.produtos.map((produto) => (
                  <ItemCardapio key={produto.id} produto={produto} />
                ))}
              </ul>
            </section>
          ))}
        </main>
        <CarrinhoLateral loja={loja} />
      </div>

      <BarraCarrinho loja={loja} />
      {informacoes && <Informacoes loja={loja} aoFechar={() => setInformacoes(false)} />}
      <Suspense>
        <FolhaDoEndereco loja={loja} />
      </Suspense>
    </div>
  );
}

function CabecalhoLoja({ loja, aoAbrirInformacoes }: { loja: Loja; aoAbrirInformacoes: () => void }) {
  const tempo = (f: { min: number; max: number }) => `${f.min} a ${f.max} min`;
  const taxa = loja.taxaModo === "bairro" ? "taxa conforme o bairro" : loja.taxaFixa > 0 ? `taxa ${formatarDinheiro(loja.taxaFixa)}` : "sem taxa";
  return (
    <header className="bg-polpa text-branco">
      <div className="mx-auto max-w-6xl px-4 pb-4 pt-[max(0.5rem,env(safe-area-inset-top))] lg:px-6 lg:pb-3">
        <div className="flex items-center justify-between gap-2">
          <Logotipo className="text-[1.375rem] min-[380px]:text-[1.625rem]" />
          <nav aria-label="Sua área" className="flex gap-1 text-[0.9375rem] font-semibold">
            <Link href="/pedidos" className="inline-flex min-h-11 items-center px-1.5">
              Pedidos
            </Link>
            <Link href="/conta" className="inline-flex min-h-11 min-w-11 items-center justify-center px-1.5">
              Conta
            </Link>
          </nav>
        </div>
        <div className="lg:flex lg:flex-wrap lg:items-center lg:gap-x-8">
        <p className="mt-2 flex items-center gap-2 text-lg font-bold lg:mt-0" role="status">
          <span className={`size-3 shrink-0 rounded-full ${loja.aberta ? "bg-[#4ccf7a]" : "bg-[#ff6b81]"}`} aria-hidden="true" />
          {loja.aberta
            ? "Aberta agora"
            : loja.motivoFechada === "pausada"
              ? "Pedidos pausados"
              : `Fechada${loja.proximaAberturaTexto ? `. Abre ${loja.proximaAberturaTexto}` : " no momento"}`}
        </p>
        {loja.motivoFechada === "pausada" && loja.mensagemPausa && <p className="mt-1 lg:w-full">{loja.mensagemPausa}</p>}
        <ul className="mt-1 text-[0.9375rem] leading-relaxed text-[#e9dcef] lg:mt-0 lg:flex lg:flex-wrap lg:gap-x-8">
          {loja.aceitaEntrega && (
            <li>
              Entrega em {tempo(loja.tempoEntrega)}, {taxa}
            </li>
          )}
          {loja.aceitaRetirada && <li>Retirada em {tempo(loja.tempoRetirada)}</li>}
          {loja.pedidoMinimo > 0 && <li>Pedido mínimo de {formatarDinheiro(loja.pedidoMinimo)}</li>}
        </ul>
        <button type="button" onClick={aoAbrirInformacoes} className="mt-1 inline-flex min-h-11 items-center font-bold underline underline-offset-4 lg:mt-0">
          {loja.endereco ? "Horários e endereço" : "Horários de funcionamento"}
        </button>
        </div>
      </div>
    </header>
  );
}

function Informacoes({ loja, aoFechar }: { loja: Loja; aoFechar: () => void }) {
  return (
    <Folha rotulo="Informações da loja" aoFechar={aoFechar}>
      <div className="overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-2xl">{loja.nome}</h2>
          <BotaoFechar aoFechar={aoFechar} />
        </div>
        {loja.descricao && <p className="mt-1">{loja.descricao}</p>}
        <h3 className="mt-5 text-lg">Horários</h3>
        <dl className="divide-y divide-[#e4d8ea]">
          {DIAS.map((dia, i) => (
            <div key={dia} className="flex justify-between gap-4 py-2">
              <dt>{dia}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {loja.horarios[i]?.length ? loja.horarios[i].map((h) => `${h.abre} às ${h.fecha}`).join(" e ") : "Fechado"}
              </dd>
            </div>
          ))}
        </dl>
        {loja.endereco && (
          <>
            <h3 className="mt-5 text-lg">Endereço</h3>
            <p>{loja.endereco}</p>
          </>
        )}
        {loja.whatsapp && (
          <p className="mt-4">
            <a className="botao botao-contorno w-full" href={`https://wa.me/${loja.whatsapp}`} target="_blank" rel="noopener noreferrer">
              Conversar pelo WhatsApp
            </a>
          </p>
        )}
      </div>
    </Folha>
  );
}

function PedidoEmAndamento() {
  const [pedido, setPedido] = useState<PedidoNaLista | null>(null);
  useEffect(() => {
    const controle = new AbortController();
    const sinal = controle.signal;
    (async () => {
      const eu = await api<Eu>("/api/eu", { sinal });
      if (!eu.cliente) return;
      const { pedidos } = await api<{ pedidos: PedidoNaLista[] }>("/api/pedidos", { sinal });
      const limite = Date.now() - 12 * 3_600_000;
      setPedido(pedidos.find((p) => !statusFinal(p.status) && Date.parse(p.criadoEm) > limite) ?? null);
    })().catch(() => {});
    return () => controle.abort();
  }, []);
  if (!pedido) return null;
  return (
    <Link href={`/pedido/${pedido.token}`} className="block bg-banana text-polpa">
      <span className="mx-auto flex min-h-12 max-w-6xl items-center justify-between gap-3 px-4 py-2 lg:px-6">
        <span>
          Pedido #{pedido.numero}: <strong>{ROTULOS_STATUS[pedido.status]}</strong>
        </span>
        <span className="shrink-0 font-bold underline underline-offset-4">Acompanhar</span>
      </span>
    </Link>
  );
}

function Busca({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  return (
    <input
      type="search"
      className="campo"
      placeholder="Buscar no cardápio"
      aria-label="Buscar no cardápio"
      enterKeyHint="search"
      autoComplete="off"
      value={valor}
      onChange={(e) => aoMudar(e.target.value)}
    />
  );
}

function Categorias({ categorias, busca, aoBuscar }: { categorias: { id: number; nome: string }[]; busca: string; aoBuscar: (v: string) => void }) {
  const [ativa, setAtiva] = useState<number | null>(null);
  const lista = useRef<HTMLUListElement>(null);
  const atual = categorias.some((c) => c.id === ativa) ? ativa : categorias[0]?.id;

  useEffect(() => {
    const aoRolar = () => {
      const secoes = [...document.querySelectorAll<HTMLElement>("[data-categoria]")];
      const noFim = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && window.scrollY > 0;
      const passadas = secoes.filter((s) => s.getBoundingClientRect().top < 190);
      const secao = noFim ? secoes.at(-1) : (passadas.at(-1) ?? secoes[0]);
      if (secao) setAtiva(Number(secao.dataset.categoria));
    };
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => window.removeEventListener("scroll", aoRolar);
  }, []);

  useEffect(() => {
    const ul = lista.current;
    const botao = ul?.querySelector<HTMLElement>('[aria-current="true"]');
    if (ul && botao && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: botao.offsetLeft - 16, behavior: "smooth" });
  }, [atual]);

  const ir = (id: number) => {
    document.getElementById(`categoria-${id}`)?.scrollIntoView({ behavior: "smooth" });
    setAtiva(id);
  };

  return (
    <nav aria-label="Categorias" className="sticky top-0 z-20 border-b border-[#e4d8ea] bg-branco lg:top-4 lg:mt-5 lg:self-start lg:border-0">
      <div className="px-4 pt-3 lg:hidden">
        <Busca valor={busca} aoMudar={aoBuscar} />
      </div>
      <ul ref={lista} className="sem-barra relative flex gap-1 overflow-x-auto px-2 lg:flex-col lg:px-0">
        {categorias.map((c) => (
          <li key={c.id} className="shrink-0">
            <button
              type="button"
              onClick={() => ir(c.id)}
              aria-current={atual === c.id ? "true" : undefined}
              className="min-h-12 cursor-pointer whitespace-nowrap border-b-4 border-transparent px-2 font-semibold aria-[current]:border-acai aria-[current]:font-bold aria-[current]:text-acai lg:w-full lg:whitespace-normal lg:border-b-0 lg:border-l-4 lg:px-3 lg:text-left"
            >
              {c.nome}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ItemCardapio({ produto }: { produto: Produto }) {
  const menor = Math.min(...produto.tamanhos.filter((t) => t.disponivel || !produto.disponivel).map((t) => t.preco));
  const variosPrecos = new Set(produto.tamanhos.map((t) => t.preco)).size > 1 || produto.grupos.length > 0;
  return (
    <li>
      <button
        type="button"
        disabled={!produto.disponivel}
        onClick={() => abrirProduto(produto.id)}
        className="flex w-full cursor-pointer items-center gap-4 py-4 text-left disabled:cursor-default"
      >
        <span className={`min-w-0 flex-1 ${produto.disponivel ? "" : "opacity-60"}`}>
          <span className="block font-titulo text-xl font-extrabold leading-tight">{produto.nome}</span>
          {produto.descricao && <span className="mt-1 line-clamp-2 text-[0.9375rem] leading-snug text-acai">{produto.descricao}</span>}
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {produto.disponivel ? (
              <span className="tabular-nums">
                {variosPrecos && "a partir de "}
                <strong>{formatarDinheiro(menor)}</strong>
              </span>
            ) : (
              <strong>Esgotado</strong>
            )}
            {produto.destaque && produto.disponivel && (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-acai">
                <span className="size-2 rounded-full bg-banana ring-1 ring-polpa/30" aria-hidden="true" />
                Destaque
              </span>
            )}
          </span>
        </span>
        <Miniatura
          imagemUrl={produto.imagemUrl}
          ilustracao={produto.ilustracao}
          cores={coresDaReceita(produto.descricao)}
          className={`size-24 sm:size-28 ${produto.disponivel ? "" : "opacity-50 grayscale"}`}
        />
      </button>
    </li>
  );
}

const coresDaReceita = (descricao: string) => {
  const cores = camadasDaReceita(descricao).map((c) => c.cor);
  return cores.length ? cores : undefined;
};

function CarrinhoLateral({ loja }: { loja: Loja }) {
  const { pronto, linhas, subtotal, avisos, problema } = useCarrinhoRevisado(loja);
  const falta = loja.pedidoMinimo - subtotal;
  return (
    <aside aria-label="Seu carrinho" className="sticky top-4 mt-5 hidden max-h-[calc(100dvh-2rem)] flex-col self-start rounded-2xl bg-espuma p-4 lg:flex">
      <h2 className="text-2xl">Seu carrinho</h2>
      {avisos.map((a) => (
        <p key={a} role="status" className="mt-2 text-sm font-semibold text-morango">
          {a}
        </p>
      ))}
      {!pronto || linhas.length === 0 ? (
        <div className="py-4 text-center">
          <CopoMontado camadas={[]} nivel={0} colher={false} className="mx-auto h-36" />
          <p className="mt-2">Ainda está vazio. Toque em um item para montar.</p>
        </div>
      ) : (
        <>
          <ul className="mt-2 min-h-0 flex-1 divide-y divide-[#d9c8de] overflow-y-auto">
            {linhas.map((l) => (
              <li key={l.chave} className="py-3">
                <div className="flex justify-between gap-2">
                  <strong>
                    {l.produto.nome}
                    {l.produto.tamanhos.length > 1 && `, ${l.calculado.tamanho}`}
                  </strong>
                  <span className="shrink-0 font-bold tabular-nums">{formatarDinheiro(l.calculado.total)}</span>
                </div>
                <p className="line-clamp-2 text-sm text-acai">{resumoOpcoes(l.calculado)}</p>
                {l.problema && <p className="text-sm font-semibold text-morango">{l.problema}</p>}
                <div className="mt-1 flex items-center justify-between">
                  <Passo
                    valor={l.item.quantidade}
                    nome={l.produto.nome}
                    maximo={50}
                    minimo={0}
                    aoMudar={(v) => (v ? acoes.quantidade(l.chave, v) : acoes.remover(l.chave))}
                  />
                  <button type="button" className="botao-texto" onClick={() => abrirProduto(l.produto.id, l.chave)}>
                    Editar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-[#d9c8de] pt-3">
            <p className="flex justify-between text-lg">
              <span>Subtotal</span>
              <strong className="tabular-nums">{formatarDinheiro(subtotal)}</strong>
            </p>
            {falta > 0 && <p className="mt-1 text-sm font-semibold">Faltam {formatarDinheiro(falta)} para o pedido mínimo.</p>}
            <Link href={problema || falta > 0 ? "/carrinho" : "/finalizar"} className="botao botao-principal mt-3 w-full">
              {problema || falta > 0 ? "Ver carrinho" : "Finalizar pedido"}
            </Link>
          </div>
        </>
      )}
    </aside>
  );
}

function BarraCarrinho({ loja }: { loja: Loja }) {
  const { quantidade, subtotal } = useCarrinhoRevisado(loja);
  if (quantidade === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e4d8ea] bg-branco px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      <Link href="/carrinho" className="botao botao-principal mx-auto flex w-full max-w-xl !justify-between">
        <span>Ver carrinho</span>
        <span className="tabular-nums">
          {plural(quantidade, "item", "itens")}, {formatarDinheiro(subtotal)}
        </span>
      </Link>
    </div>
  );
}
