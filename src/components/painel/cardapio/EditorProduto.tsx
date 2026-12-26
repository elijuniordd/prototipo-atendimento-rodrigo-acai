"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Desenho } from "@/components/marca/Desenho";
import type { CategoriaPainel, DadosProduto, Grupo, Ilustracao, ProdutoPainel } from "@/lib/tipos";
import { camposDe, chamar, mensagemDe } from "../chamar";
import { esquecerAlteracoes, useAlteracoesNaoSalvas } from "../saida";
import {
  Alerta,
  AreaTexto,
  Botao,
  Campo,
  CampoDinheiro,
  Carregando,
  classesBotao,
  Confirmar,
  ERRO_DINHEIRO,
  juntar,
  Marcador,
  paraCentavos,
  Selecao,
  textoDinheiro,
  Titulo,
} from "../ui";
import { useCarregar } from "../useCarregar";
import { reduzirImagem } from "./imagem";
import { mover, Ordem } from "./Ordem";

const DESENHOS: [Ilustracao, string][] = [
  ["copo", "Copo"],
  ["barca", "Barca"],
  ["tigela", "Tigela"],
  ["vitamina", "Vitamina"],
  ["garrafa", "Garrafa"],
];

export function EditorProduto({ id, categoriaInicial }: { id: number | null; categoriaInicial: number | null }) {
  const categorias = useCarregar<{ categorias: CategoriaPainel[] }>("/api/painel/categorias");
  const produtos = useCarregar<{ produtos: ProdutoPainel[] }>("/api/painel/produtos");
  const grupos = useCarregar<{ grupos: Grupo[] }>("/api/painel/grupos");
  const falhou = categorias.erro ?? produtos.erro ?? grupos.erro;

  const voltar = (
    <Link href="/painel/cardapio" className="inline-flex min-h-11 items-center font-semibold text-acai underline">
      Voltar ao cardápio
    </Link>
  );

  if (!categorias.dados || !produtos.dados || !grupos.dados) {
    return (
      <>
        {voltar}
        <Carregando
          erro={falhou}
          onTentar={() => {
            categorias.recarregar();
            produtos.recarregar();
            grupos.recarregar();
          }}
        />
      </>
    );
  }
  const produto = produtos.dados.produtos.find((p) => p.id === id) ?? null;
  if (id !== null && !produto) {
    return (
      <>
        <Alerta>Produto não encontrado.</Alerta>
        {voltar}
      </>
    );
  }
  return (
    <div className="mx-auto max-w-2xl">
      {voltar}
      <Formulario
        produto={produto}
        categorias={categorias.dados.categorias}
        grupos={grupos.dados.grupos}
        categoriaInicial={categoriaInicial}
        ordemNova={produtos.dados.produtos.length}
      />
    </div>
  );
}

interface LinhaTamanho {
  chave: string;
  id?: number;
  nome: string;
  preco: string;
  gratis: string;
  disponivel: boolean;
}

function Formulario({
  produto,
  categorias,
  grupos,
  categoriaInicial,
  ordemNova,
}: {
  produto: ProdutoPainel | null;
  categorias: CategoriaPainel[];
  grupos: Grupo[];
  categoriaInicial: number | null;
  ordemNova: number;
}) {
  const router = useRouter();
  const [inicial] = useState(() => ({
    categoriaId: produto?.categoriaId ?? categoriaInicial ?? categorias[0]?.id ?? 0,
    nome: produto?.nome ?? "",
    descricao: produto?.descricao ?? "",
    imagemId: produto?.imagemId ?? null,
    imagemUrl: produto?.imagemUrl ?? null,
    ilustracao: produto?.ilustracao ?? ("copo" as Ilustracao),
    destaque: produto?.destaque ?? false,
    disponivel: produto?.disponivel ?? true,
    tamanhos: (produto?.tamanhos.map((t) => ({
      chave: String(t.id),
      id: t.id,
      nome: t.nome,
      preco: textoDinheiro(t.preco),
      gratis: String(t.gratis),
      disponivel: t.disponivel,
    })) ?? [{ chave: "novo", nome: "Único", preco: "", gratis: "0", disponivel: true }]) as LinhaTamanho[],
    grupoIds: produto?.grupoIds ?? [],
  }));
  const [form, setForm] = useState(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [excluir, setExcluir] = useState(false);
  const sujo = JSON.stringify(form) !== JSON.stringify(inicial);
  useAlteracoesNaoSalvas(sujo);

  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const mudarTamanho = (chave: string, parte: Partial<LinhaTamanho>) =>
    setForm((f) => ({ ...f, tamanhos: f.tamanhos.map((t) => (t.chave === chave ? { ...t, ...parte } : t)) }));

  async function enviarFoto(arquivo: File) {
    setErroFoto(null);
    setEnviandoFoto(true);
    try {
      const blob = await reduzirImagem(arquivo).catch(() => {
        throw new Error("foto");
      });
      const dados = new FormData();
      dados.set("arquivo", blob, "foto");
      const { id, url } = await chamar<{ id: string; url: string }>("/api/painel/imagens", { corpo: dados });
      mudar({ imagemId: id, imagemUrl: url });
    } catch (e) {
      setErroFoto(
        e instanceof Error && e.message === "foto" ? "Não deu para abrir essa imagem. Escolha outra." : mensagemDe(e),
      );
    } finally {
      setEnviandoFoto(false);
    }
  }

  function sairParaCardapio() {
    esquecerAlteracoes();
    router.push("/painel/cardapio");
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const invalidos: Record<string, string> = {};
    const tamanhos = form.tamanhos.map((t, i) => {
      const preco = paraCentavos(t.preco);
      if (preco === null) invalidos[`tamanhos.${i}.preco`] = ERRO_DINHEIRO;
      return { id: t.id, nome: t.nome, preco: preco ?? 0, gratis: Number(t.gratis), disponivel: t.disponivel };
    });
    setCampos(invalidos);
    if (Object.keys(invalidos).length) return setErro("Confira os campos marcados.");
    const dados: DadosProduto = {
      categoriaId: form.categoriaId,
      nome: form.nome,
      descricao: form.descricao,
      imagemId: form.imagemId,
      ilustracao: form.ilustracao,
      destaque: form.destaque,
      disponivel: form.disponivel,
      ordem: produto?.ordem ?? ordemNova,
      tamanhos,
      grupoIds: form.grupoIds,
    };
    setEnviando(true);
    setErro(null);
    try {
      await chamar(produto ? `/api/painel/produtos/${produto.id}` : "/api/painel/produtos", {
        metodo: produto ? "PUT" : "POST",
        corpo: dados,
      });
      sairParaCardapio();
    } catch (falha) {
      setCampos(camposDe(falha));
      setErro(mensagemDe(falha));
      setEnviando(false);
    }
  }

  const escolhidos = form.grupoIds.flatMap((gid) => grupos.find((g) => g.id === gid) ?? []);
  const livres = grupos.filter((g) => !form.grupoIds.includes(g.id));
  const temComplemento = escolhidos.some((g) => g.tipo === "complemento");

  return (
    <form onSubmit={salvar} noValidate className="space-y-6">
      <Titulo>{produto ? "Editar produto" : "Novo produto"}</Titulo>

      <section className="space-y-3">
        <Campo rotulo="Nome" value={form.nome} maxLength={80} erro={campos.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <AreaTexto rotulo="Descrição" value={form.descricao} maxLength={300} erro={campos.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
        <Selecao rotulo="Categoria" value={form.categoriaId} erro={campos.categoriaId} onChange={(e) => mudar({ categoriaId: Number(e.target.value) })}>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Selecao>
        <div className="flex flex-wrap gap-x-6">
          <Marcador rotulo="Disponível" marcado={form.disponivel} onMudar={(disponivel) => mudar({ disponivel })} />
          <Marcador rotulo="Destaque no cardápio" marcado={form.destaque} onMudar={(destaque) => mudar({ destaque })} />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xl">Foto</h2>
        <div className="flex items-center gap-4">
          {form.imagemUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.imagemUrl} alt="Foto do produto" className="size-28 rounded-md object-cover" />
          ) : (
            <Desenho ilustracao={form.ilustracao} className="size-28" />
          )}
          <div className="flex flex-col items-start gap-2">
            <label className={juntar(classesBotao(), "focus-within:outline-3 focus-within:outline-acai")}>
              {enviandoFoto ? "Enviando..." : form.imagemUrl ? "Trocar foto" : "Enviar foto"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={enviandoFoto}
                onChange={(e) => {
                  const arquivo = e.target.files?.[0];
                  if (arquivo) void enviarFoto(arquivo);
                  e.target.value = "";
                }}
              />
            </label>
            {form.imagemUrl && (
              <Botao variante="perigo" onClick={() => mudar({ imagemId: null, imagemUrl: null })}>
                Remover foto
              </Botao>
            )}
          </div>
        </div>
        {erroFoto && (
          <div className="mt-2">
            <Alerta>{erroFoto}</Alerta>
          </div>
        )}
        <fieldset className="mt-3">
          <legend className="text-sm font-semibold">Desenho usado quando não há foto</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {DESENHOS.map(([valor, rotulo]) => (
              <label
                key={valor}
                className={juntar(
                  "flex min-w-16 cursor-pointer flex-col items-center rounded-md border-2 p-1 text-sm focus-within:outline-3 focus-within:outline-acai",
                  form.ilustracao === valor ? "border-acai bg-espuma font-bold" : "border-polpa/20",
                )}
              >
                <input type="radio" name="ilustracao" className="sr-only" checked={form.ilustracao === valor} onChange={() => mudar({ ilustracao: valor })} />
                <Desenho ilustracao={valor} className="size-12" />
                {rotulo}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section>
        <h2 className="text-xl">Tamanhos e preços</h2>
        {temComplemento && (
          <p className="text-sm text-polpa/75">Inclusos: quantos complementos já vêm no preço do tamanho.</p>
        )}
        <ul className="divide-y divide-polpa/15">
          {form.tamanhos.map((t, i) => (
            <li key={t.chave} className="py-3">
              <div className="grid grid-cols-[1fr_6rem_4.5rem] items-start gap-2 sm:grid-cols-[1fr_8rem_6rem]">
                <Campo rotulo="Tamanho" value={t.nome} maxLength={40} erro={campos[`tamanhos.${i}.nome`]} onChange={(e) => mudarTamanho(t.chave, { nome: e.target.value })} />
                <CampoDinheiro rotulo="Preço (R$)" valor={t.preco} erro={campos[`tamanhos.${i}.preco`]} onMudar={(preco) => mudarTamanho(t.chave, { preco })} />
                <Campo rotulo="Inclusos" inputMode="numeric" value={t.gratis} erro={campos[`tamanhos.${i}.gratis`]} onChange={(e) => mudarTamanho(t.chave, { gratis: e.target.value.replace(/\D/g, "") })} />
              </div>
              <div className="flex flex-wrap items-center justify-between">
                <Marcador rotulo="Disponível" marcado={t.disponivel} onMudar={(disponivel) => mudarTamanho(t.chave, { disponivel })} />
                <div className="flex">
                  <Ordem nome={t.nome || "tamanho"} indice={i} total={form.tamanhos.length} onMover={(p) => mudar({ tamanhos: mover(form.tamanhos, i, p) })} />
                  <Botao
                    variante="discreto"
                    className="!text-morango"
                    disabled={form.tamanhos.length === 1}
                    aria-label={`Remover ${t.nome || "tamanho"}`}
                    onClick={() => mudar({ tamanhos: form.tamanhos.filter((x) => x.chave !== t.chave) })}
                  >
                    Remover
                  </Botao>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {campos.tamanhos && <Alerta>{campos.tamanhos}</Alerta>}
        <Botao
          disabled={form.tamanhos.length >= 10}
          onClick={() => mudar({ tamanhos: [...form.tamanhos, { chave: `n${Date.now()}`, nome: "", preco: "", gratis: "0", disponivel: true }] })}
        >
          Adicionar tamanho
        </Botao>
      </section>

      <section>
        <h2 className="text-xl">Complementos e adicionais</h2>
        {escolhidos.length === 0 && <p className="py-2 text-polpa/75">Nenhum grupo neste produto.</p>}
        <ul className="divide-y divide-polpa/15">
          {escolhidos.map((g, i) => (
            <li key={g.id} className="flex items-center gap-2 py-1">
              <span className="min-w-0 flex-1 font-semibold break-words">{g.nome}</span>
              <Ordem nome={g.nome} indice={i} total={escolhidos.length} onMover={(p) => mudar({ grupoIds: mover(form.grupoIds, i, p) })} />
              <Botao variante="discreto" aria-label={`Tirar ${g.nome} do produto`} onClick={() => mudar({ grupoIds: form.grupoIds.filter((x) => x !== g.id) })}>
                Tirar
              </Botao>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 pt-2">
          {livres.map((g) => (
            <Botao key={g.id} onClick={() => mudar({ grupoIds: [...form.grupoIds, g.id] })}>
              Incluir {g.nome}
            </Botao>
          ))}
        </div>
      </section>

      {produto && (
        <Botao variante="perigo" onClick={() => setExcluir(true)}>
          Excluir produto
        </Botao>
      )}

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-3 space-y-2 border-t border-polpa/15 bg-branco px-3 py-3 lg:bottom-0">
        {erro && <Alerta>{erro}</Alerta>}
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold" role="status">
            {sujo ? "Alterações não salvas" : ""}
          </span>
          <Botao type="submit" variante="principal" disabled={enviando || enviandoFoto}>
            {enviando ? "Salvando..." : "Salvar produto"}
          </Botao>
        </div>
      </div>

      {excluir && (
        <Confirmar
          titulo="Excluir produto?"
          texto={`"${produto?.nome}" sai do cardápio. Pedidos antigos continuam guardados.`}
          acao="Excluir"
          onFechar={() => setExcluir(false)}
          onConfirmar={async () => {
            try {
              await chamar(`/api/painel/produtos/${produto!.id}`, { metodo: "DELETE" });
              sairParaCardapio();
            } catch (falha) {
              setErro(mensagemDe(falha));
            }
          }}
        />
      )}
    </form>
  );
}
