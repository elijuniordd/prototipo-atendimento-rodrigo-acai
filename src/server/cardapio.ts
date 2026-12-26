import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type {
  Categoria,
  CategoriaPainel,
  DadosCategoria,
  DadosGrupo,
  DadosProduto,
  Grupo,
  Produto,
  ProdutoPainel,
} from "@/lib/tipos";
import type { Banco } from "./db";
import * as t from "./db/esquema";
import { conflito, invalido, naoEncontrado } from "./erros";

export const urlImagem = (id: string | null) => (id ? `/api/imagens/${id}` : null);

export async function listarGrupos(db: Banco): Promise<Grupo[]> {
  const grupos = await db.select().from(t.grupos).orderBy(asc(t.grupos.ordem), asc(t.grupos.id));
  const opcoes = await db.select().from(t.opcoes).orderBy(asc(t.opcoes.ordem), asc(t.opcoes.id));
  return grupos.map((g) => ({
    ...g,
    opcoes: opcoes
      .filter((o) => o.grupoId === g.id)
      .map(({ id, nome, preco, cor, disponivel }) => ({ id, nome, preco, cor, disponivel })),
  }));
}

export async function listarProdutos(db: Banco): Promise<ProdutoPainel[]> {
  const produtos = await db
    .select()
    .from(t.produtos)
    .where(eq(t.produtos.arquivado, false))
    .orderBy(asc(t.produtos.ordem), asc(t.produtos.id));
  const tamanhos = await db.select().from(t.tamanhos).orderBy(asc(t.tamanhos.ordem), asc(t.tamanhos.id));
  const ligacoes = await db.select().from(t.produtoGrupos).orderBy(asc(t.produtoGrupos.ordem));
  return produtos.map((p) => ({
    id: p.id,
    categoriaId: p.categoriaId ?? 0,
    nome: p.nome,
    descricao: p.descricao,
    imagemId: p.imagemId,
    imagemUrl: urlImagem(p.imagemId),
    ilustracao: p.ilustracao,
    destaque: p.destaque,
    disponivel: p.disponivel,
    ordem: p.ordem,
    tamanhos: tamanhos
      .filter((s) => s.produtoId === p.id)
      .map(({ id, nome, preco, gratis, disponivel }) => ({ id, nome, preco, gratis, disponivel })),
    grupoIds: ligacoes.filter((l) => l.produtoId === p.id).map((l) => l.grupoId),
  }));
}

/** Cardápio visível ao cliente: categorias ativas, produtos não arquivados. */
export async function lerCardapio(db: Banco): Promise<Categoria[]> {
  const categorias = await db
    .select()
    .from(t.categorias)
    .where(eq(t.categorias.ativa, true))
    .orderBy(asc(t.categorias.ordem), asc(t.categorias.id));
  const produtos = await listarProdutos(db);
  const grupos = new Map((await listarGrupos(db)).map((g) => [g.id, g]));
  const montar = (p: ProdutoPainel): Produto => ({
    id: p.id,
    nome: p.nome,
    descricao: p.descricao,
    imagemUrl: p.imagemUrl,
    ilustracao: p.ilustracao,
    destaque: p.destaque,
    disponivel: p.disponivel && p.tamanhos.some((s) => s.disponivel),
    tamanhos: p.tamanhos,
    grupos: p.grupoIds.flatMap((id) => grupos.get(id) ?? []),
  });
  return categorias
    .map((c) => ({ id: c.id, nome: c.nome, produtos: produtos.filter((p) => p.categoriaId === c.id).map(montar) }))
    .filter((c) => c.produtos.length > 0);
}

export async function listarCategorias(db: Banco): Promise<CategoriaPainel[]> {
  return db
    .select({
      id: t.categorias.id,
      nome: t.categorias.nome,
      ordem: t.categorias.ordem,
      ativa: t.categorias.ativa,
      totalProdutos: sql<number>`(select count(*)::int from ${t.produtos} where ${t.produtos.categoriaId} = ${t.categorias}.id and not ${t.produtos.arquivado})`,
    })
    .from(t.categorias)
    .orderBy(asc(t.categorias.ordem), asc(t.categorias.id));
}

/** Cria (sem id) ou atualiza. Devolve o id. */
export async function salvarCategoria(db: Banco, dados: DadosCategoria, id?: number): Promise<number> {
  const [linha] = id
    ? await db.update(t.categorias).set(dados).where(eq(t.categorias.id, id)).returning({ id: t.categorias.id })
    : await db.insert(t.categorias).values(dados).returning({ id: t.categorias.id });
  if (!linha) throw naoEncontrado("Categoria não encontrada.");
  return linha.id;
}

export async function excluirCategoria(db: Banco, id: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [produto] = await tx
      .select({ id: t.produtos.id })
      .from(t.produtos)
      .where(and(eq(t.produtos.categoriaId, id), eq(t.produtos.arquivado, false)))
      .limit(1);
    if (produto) throw conflito("categoria_com_produtos", "Mova ou exclua os produtos desta categoria antes.");
    const [linha] = await tx.delete(t.categorias).where(eq(t.categorias.id, id)).returning({ id: t.categorias.id });
    if (!linha) throw naoEncontrado("Categoria não encontrada.");
  });
}

/** Grava produto, tamanhos e grupos juntos; tamanhos com id são atualizados no lugar. */
export async function salvarProduto(db: Banco, dados: DadosProduto, id?: number): Promise<number> {
  const { tamanhos, grupoIds, ...campos } = dados;
  return db.transaction(async (tx) => {
    const [categoria] = await tx.select().from(t.categorias).where(eq(t.categorias.id, campos.categoriaId));
    if (!categoria) throw invalido("categoria_invalida", "Escolha uma categoria.", { categoriaId: "Inválida." });
    if (campos.imagemId) {
      const [imagem] = await tx.select({ id: t.imagens.id }).from(t.imagens).where(eq(t.imagens.id, campos.imagemId));
      if (!imagem) throw invalido("imagem_invalida", "Envie a imagem novamente.", { imagemId: "Não encontrada." });
    }
    const grupos = grupoIds.length
      ? await tx.select({ id: t.grupos.id }).from(t.grupos).where(inArray(t.grupos.id, grupoIds))
      : [];
    if (grupos.length !== grupoIds.length) {
      throw invalido("grupo_invalido", "Há um grupo de opções inexistente ou repetido.");
    }

    const [produto] = id
      ? await tx
          .update(t.produtos)
          .set(campos)
          .where(and(eq(t.produtos.id, id), eq(t.produtos.arquivado, false)))
          .returning({ id: t.produtos.id })
      : await tx.insert(t.produtos).values(campos).returning({ id: t.produtos.id });
    if (!produto) throw naoEncontrado("Produto não encontrado.");

    const mantidos = tamanhos.flatMap((s) => s.id ?? []);
    await tx
      .delete(t.tamanhos)
      .where(
        and(
          eq(t.tamanhos.produtoId, produto.id),
          mantidos.length ? notInArray(t.tamanhos.id, mantidos) : undefined,
        ),
      );
    for (const [ordem, { id: tamanhoId, ...tamanho }] of tamanhos.entries()) {
      if (tamanhoId) {
        const [linha] = await tx
          .update(t.tamanhos)
          .set({ ...tamanho, ordem })
          .where(and(eq(t.tamanhos.id, tamanhoId), eq(t.tamanhos.produtoId, produto.id)))
          .returning({ id: t.tamanhos.id });
        if (!linha) throw invalido("tamanho_invalido", "Há um tamanho que não pertence a este produto.");
      } else {
        await tx.insert(t.tamanhos).values({ ...tamanho, ordem, produtoId: produto.id });
      }
    }

    await tx.delete(t.produtoGrupos).where(eq(t.produtoGrupos.produtoId, produto.id));
    if (grupoIds.length) {
      await tx
        .insert(t.produtoGrupos)
        .values(grupoIds.map((grupoId, ordem) => ({ produtoId: produto.id, grupoId, ordem })));
    }
    return produto.id;
  });
}

/** Produto que já foi vendido é arquivado, para o histórico continuar íntegro. */
export async function excluirProduto(db: Banco, id: number): Promise<{ arquivado: boolean }> {
  const [vendido] = await db
    .select({ id: t.pedidos.id })
    .from(t.pedidos)
    .where(sql`${t.pedidos.itens} @> ${JSON.stringify([{ produtoId: id }])}::jsonb`)
    .limit(1);
  const [linha] = vendido
    ? await db.update(t.produtos).set({ arquivado: true }).where(eq(t.produtos.id, id)).returning({ id: t.produtos.id })
    : await db.delete(t.produtos).where(eq(t.produtos.id, id)).returning({ id: t.produtos.id });
  if (!linha) throw naoEncontrado("Produto não encontrado.");
  return { arquivado: Boolean(vendido) };
}

export async function salvarGrupo(db: Banco, dados: DadosGrupo, id?: number): Promise<number> {
  const { opcoes, ...campos } = dados;
  return db.transaction(async (tx) => {
    const [grupo] = id
      ? await tx.update(t.grupos).set(campos).where(eq(t.grupos.id, id)).returning({ id: t.grupos.id })
      : await tx.insert(t.grupos).values(campos).returning({ id: t.grupos.id });
    if (!grupo) throw naoEncontrado("Grupo não encontrado.");

    const mantidas = opcoes.flatMap((o) => o.id ?? []);
    await tx
      .delete(t.opcoes)
      .where(and(eq(t.opcoes.grupoId, grupo.id), mantidas.length ? notInArray(t.opcoes.id, mantidas) : undefined));
    for (const [ordem, { id: opcaoId, ...opcao }] of opcoes.entries()) {
      if (opcaoId) {
        const [linha] = await tx
          .update(t.opcoes)
          .set({ ...opcao, ordem })
          .where(and(eq(t.opcoes.id, opcaoId), eq(t.opcoes.grupoId, grupo.id)))
          .returning({ id: t.opcoes.id });
        if (!linha) throw invalido("opcao_invalida", "Há uma opção que não pertence a este grupo.");
      } else {
        await tx.insert(t.opcoes).values({ ...opcao, ordem, grupoId: grupo.id });
      }
    }
    return grupo.id;
  });
}

export async function excluirGrupo(db: Banco, id: number): Promise<void> {
  const [linha] = await db.delete(t.grupos).where(eq(t.grupos.id, id)).returning({ id: t.grupos.id });
  if (!linha) throw naoEncontrado("Grupo não encontrado.");
}

export async function marcarDisponibilidade(
  db: Banco,
  alvo: "produto" | "opcao",
  id: number,
  disponivel: boolean,
): Promise<void> {
  const tabela = alvo === "produto" ? t.produtos : t.opcoes;
  const [linha] = await db.update(tabela).set({ disponivel }).where(eq(tabela.id, id)).returning({ id: tabela.id });
  if (!linha) throw naoEncontrado();
}
