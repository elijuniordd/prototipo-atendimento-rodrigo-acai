"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Desenho } from "@/components/marca/Desenho";
import { formatarDinheiro } from "@/lib/dinheiro";
import type { CategoriaPainel, DadosProduto, Grupo, ProdutoPainel } from "@/lib/tipos";
import { camposDe, chamar, mensagemDe } from "../chamar";
import { Alerta, Botao, Campo, Carregando, Chave, classesBotao, Confirmar, Dialogo, juntar, Marcador, Titulo } from "../ui";
import { useCarregar } from "../useCarregar";
import { EditorGrupo } from "./EditorGrupo";
import { mover, Ordem } from "./Ordem";

export function paraDados(p: ProdutoPainel): DadosProduto {
  return {
    categoriaId: p.categoriaId,
    nome: p.nome,
    descricao: p.descricao,
    imagemId: p.imagemId,
    ilustracao: p.ilustracao,
    destaque: p.destaque,
    disponivel: p.disponivel,
    ordem: p.ordem,
    tamanhos: p.tamanhos,
    grupoIds: p.grupoIds,
  };
}

const precos = (p: ProdutoPainel) => p.tamanhos.map((t) => `${t.nome} ${formatarDinheiro(t.preco)}`).join(" · ");

export function TelaCardapio() {
  const [aba, setAba] = useState<"produtos" | "grupos">("produtos");
  const categorias = useCarregar<{ categorias: CategoriaPainel[] }>("/api/painel/categorias");
  const produtos = useCarregar<{ produtos: ProdutoPainel[] }>("/api/painel/produtos");
  const grupos = useCarregar<{ grupos: Grupo[] }>("/api/painel/grupos");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [categoria, setCategoria] = useState<CategoriaPainel | "nova" | null>(null);
  const [excluir, setExcluir] = useState<CategoriaPainel | null>(null);
  const [grupo, setGrupo] = useState<Grupo | "novo" | null>(null);

  const falhou = categorias.erro ?? produtos.erro ?? grupos.erro;
  const listaCategorias = categorias.dados?.categorias;
  const listaProdutos = produtos.dados?.produtos;
  const listaGrupos = grupos.dados?.grupos;

  const recarregarTudo = useCallback(() => {
    categorias.recarregar();
    produtos.recarregar();
    grupos.recarregar();
  }, [categorias, produtos, grupos]);

  async function executar(acao: () => Promise<unknown>) {
    setErro(null);
    setSalvando(true);
    try {
      await acao();
    } catch (e) {
      setErro(mensagemDe(e));
      recarregarTudo();
    } finally {
      setSalvando(false);
    }
  }

  const disponibilidadeProduto = (p: ProdutoPainel, disponivel: boolean) =>
    executar(async () => {
      produtos.setDados((d) => d && { produtos: d.produtos.map((x) => (x.id === p.id ? { ...x, disponivel } : x)) });
      await chamar(`/api/painel/produtos/${p.id}`, { metodo: "PATCH", corpo: { disponivel } });
    });

  const disponibilidadeOpcao = (id: number, disponivel: boolean) =>
    executar(async () => {
      grupos.setDados(
        (d) =>
          d && {
            grupos: d.grupos.map((g) => ({
              ...g,
              opcoes: g.opcoes.map((o) => (o.id === id ? { ...o, disponivel } : o)),
            })),
          },
      );
      await chamar(`/api/painel/opcoes/${id}`, { metodo: "PATCH", corpo: { disponivel } });
    });

  const moverCategoria = (indice: number, passo: -1 | 1) =>
    executar(async () => {
      const nova = mover(listaCategorias!, indice, passo);
      for (const [ordem, c] of nova.entries()) {
        if (c.ordem === ordem) continue;
        await chamar(`/api/painel/categorias/${c.id}`, {
          metodo: "PUT",
          corpo: { nome: c.nome, ativa: c.ativa, ordem },
        });
      }
      categorias.recarregar();
    });

  const moverProduto = (daCategoria: ProdutoPainel[], indice: number, passo: -1 | 1) =>
    executar(async () => {
      for (const [ordem, p] of mover(daCategoria, indice, passo).entries()) {
        if (p.ordem === ordem) continue;
        await chamar(`/api/painel/produtos/${p.id}`, { metodo: "PUT", corpo: { ...paraDados(p), ordem } });
      }
      produtos.recarregar();
    });

  return (
    <div className="mx-auto max-w-3xl">
      <Titulo>Cardápio</Titulo>
      <div className="mb-4 grid grid-cols-2 border-b border-polpa/15" role="tablist">
        {(
          [
            ["produtos", "Produtos"],
            ["grupos", "Complementos e adicionais"],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={juntar(
              "min-h-12 cursor-pointer border-b-4 px-2 leading-tight",
              aba === id ? "border-acai font-bold text-acai" : "border-transparent font-semibold",
            )}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {erro && (
        <div className="mb-3">
          <Alerta>{erro}</Alerta>
        </div>
      )}

      {!listaCategorias || !listaProdutos || !listaGrupos ? (
        <Carregando erro={falhou} onTentar={recarregarTudo} />
      ) : aba === "produtos" ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <Link
              href="/painel/cardapio/produto/novo"
              className={classesBotao("principal")}
              aria-disabled={listaCategorias.length === 0}
            >
              Novo produto
            </Link>
            <Botao onClick={() => setCategoria("nova")}>Nova categoria</Botao>
          </div>
          {listaCategorias.length === 0 && <p>Crie uma categoria para começar o cardápio.</p>}
          {listaCategorias.map((c, i) => {
            const daCategoria = listaProdutos.filter((p) => p.categoriaId === c.id);
            return (
              <section key={c.id} className="mb-6">
                <div className="flex items-center gap-2 border-b-2 border-polpa pb-1">
                  <h2 className="min-w-0 flex-1 text-xl break-words">
                    {c.nome}
                    {!c.ativa && <span className="ml-2 font-texto text-sm font-bold text-morango">Oculta</span>}
                  </h2>
                  <Ordem
                    nome={`categoria ${c.nome}`}
                    indice={i}
                    total={listaCategorias.length}
                    disabled={salvando}
                    onMover={(passo) => moverCategoria(i, passo)}
                  />
                  <Botao variante="discreto" onClick={() => setCategoria(c)} aria-label={`Editar categoria ${c.nome}`}>
                    Editar
                  </Botao>
                </div>
                <ul className="divide-y divide-polpa/15">
                  {daCategoria.map((p, j) => (
                    <li key={p.id} className="py-2">
                      <Link href={`/painel/cardapio/produto/${p.id}`} className="flex min-h-14 items-center gap-3">
                        {p.imagemUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imagemUrl} alt="" className="size-14 shrink-0 rounded-md object-cover" />
                        ) : (
                          <Desenho ilustracao={p.ilustracao} className="size-14 shrink-0" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold break-words">
                            {p.nome}
                            {p.destaque && <span className="ml-2 text-sm font-semibold text-acai">Destaque</span>}
                          </span>
                          <span className="block text-sm text-polpa/75">{precos(p)}</span>
                        </span>
                        <span className="text-sm font-semibold text-acai underline">Editar</span>
                      </Link>
                      <div className="flex items-center justify-between">
                        <Chave ligada={p.disponivel} nome={p.nome} onMudar={(v) => disponibilidadeProduto(p, v)} />
                        <Ordem
                          nome={p.nome}
                          indice={j}
                          total={daCategoria.length}
                          disabled={salvando}
                          onMover={(passo) => moverProduto(daCategoria, j, passo)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
                {daCategoria.length === 0 && (
                  <div className="flex flex-wrap items-center gap-3 py-2">
                    <span className="text-polpa/75">Categoria sem produtos.</span>
                    <Botao variante="perigo" onClick={() => setExcluir(c)}>
                      Excluir categoria
                    </Botao>
                  </div>
                )}
              </section>
            );
          })}
        </>
      ) : (
        <>
          <Botao variante="principal" className="mb-4" onClick={() => setGrupo("novo")}>
            Novo grupo
          </Botao>
          {listaGrupos.length === 0 && <p>Nenhum grupo de complementos ou adicionais.</p>}
          {listaGrupos.map((g) => (
            <section key={g.id} className="mb-6">
              <div className="flex items-center gap-2 border-b-2 border-polpa pb-1">
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl break-words">{g.nome}</h2>
                  <p className="text-sm text-polpa/75">
                    {g.tipo === "complemento" ? "Complementos" : "Adicionais"}, escolher de {g.minimo} a {g.maximo}
                  </p>
                </div>
                <Botao onClick={() => setGrupo(g)} aria-label={`Editar grupo ${g.nome}`}>
                  Editar
                </Botao>
              </div>
              <ul className="divide-y divide-polpa/15">
                {g.opcoes.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 py-1">
                    <span
                      aria-hidden="true"
                      className="size-5 shrink-0 rounded-full border border-polpa/30"
                      style={{ background: o.cor }}
                    />
                    <span className="min-w-0 flex-1 break-words">
                      <span className="font-semibold">{o.nome}</span>
                      <span className="block text-sm text-polpa/75">{formatarDinheiro(o.preco)}</span>
                    </span>
                    <Chave ligada={o.disponivel} nome={o.nome} onMudar={(v) => disponibilidadeOpcao(o.id, v)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {categoria && (
        <EditorCategoria
          categoria={categoria === "nova" ? null : categoria}
          proximaOrdem={listaCategorias?.length ?? 0}
          onFechar={() => setCategoria(null)}
          onSalvo={() => {
            setCategoria(null);
            categorias.recarregar();
          }}
        />
      )}
      {excluir && (
        <Confirmar
          titulo="Excluir categoria?"
          texto={`A categoria "${excluir.nome}" será excluída.`}
          acao="Excluir"
          onFechar={() => setExcluir(null)}
          onConfirmar={() =>
            executar(async () => {
              await chamar(`/api/painel/categorias/${excluir.id}`, { metodo: "DELETE" });
              categorias.recarregar();
            })
          }
        />
      )}
      {grupo && (
        <EditorGrupo
          grupo={grupo === "novo" ? null : grupo}
          proximaOrdem={listaGrupos?.length ?? 0}
          onFechar={() => setGrupo(null)}
          onSalvo={() => {
            setGrupo(null);
            grupos.recarregar();
          }}
        />
      )}
    </div>
  );
}

function EditorCategoria({
  categoria,
  proximaOrdem,
  onFechar,
  onSalvo,
}: {
  categoria: CategoriaPainel | null;
  proximaOrdem: number;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [nome, setNome] = useState(categoria?.nome ?? "");
  const [ativa, setAtiva] = useState(categoria?.ativa ?? true);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    try {
      await chamar(categoria ? `/api/painel/categorias/${categoria.id}` : "/api/painel/categorias", {
        metodo: categoria ? "PUT" : "POST",
        corpo: { nome, ativa, ordem: categoria?.ordem ?? proximaOrdem },
      });
      onSalvo();
    } catch (falha) {
      setCampos(camposDe(falha));
      setErro(mensagemDe(falha));
    }
  }

  return (
    <Dialogo
      titulo={categoria ? "Editar categoria" : "Nova categoria"}
      onFechar={onFechar}
      rodape={
        <Botao type="submit" form="form-categoria" variante="principal">
          Salvar categoria
        </Botao>
      }
    >
      <form id="form-categoria" onSubmit={salvar} className="space-y-3" noValidate>
        <Campo rotulo="Nome" value={nome} maxLength={60} erro={campos.nome} onChange={(e) => setNome(e.target.value)} />
        <Marcador rotulo="Mostrar no cardápio" marcado={ativa} onMudar={setAtiva} />
        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
