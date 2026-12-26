import type { Ilustracao } from "@/lib/tipos";
import { normalizarTelefone } from "@/lib/telefone";
import type { Banco } from "./index";
import * as t from "./esquema";

type Opcao = [nome: string, preco: number, cor: string];

const COMPLEMENTOS: Opcao[] = [
  ["Banana", 200, "#F2D675"],
  ["Morango", 400, "#D9364C"],
  ["Uva", 300, "#7A4A8C"],
  ["Kiwi", 400, "#8DB33A"],
  ["Granola", 200, "#B9823F"],
  ["Aveia", 200, "#D9C39A"],
  ["Leite em pó", 300, "#F6EBCB"],
  ["Leite condensado", 300, "#F3DFA8"],
  ["Paçoca", 300, "#C79A5B"],
  ["Amendoim", 200, "#A8743D"],
  ["Coco ralado", 200, "#F4F1EA"],
  ["Mel", 200, "#E09A1F"],
];

const ADICIONAIS: Opcao[] = [
  ["Creme de avelã", 500, "#6B3A22"],
  ["Creme de cupuaçu", 400, "#EFE0B8"],
  ["Creme de morango", 400, "#E9798C"],
  ["Leite em pó premium", 400, "#FBF1D3"],
  ["Wafer de chocolate", 300, "#5A3423"],
  ["Confete de chocolate", 300, "#2F7FC1"],
];

interface ProdutoInicial {
  nome: string;
  descricao: string;
  ilustracao: Ilustracao;
  destaque?: boolean;
  tamanhos: [nome: string, preco: number, gratis: number][];
  grupos: ("complementos" | "adicionais")[];
}

const CARDAPIO: [categoria: string, produtos: ProdutoInicial[]][] = [
  [
    "Monte seu açaí",
    [
      {
        nome: "Açaí no copo",
        descricao: "Escolha o tamanho e monte com os complementos que quiser.",
        ilustracao: "copo",
        destaque: true,
        tamanhos: [
          ["300 ml", 1400, 2],
          ["500 ml", 1800, 3],
          ["700 ml", 2400, 4],
        ],
        grupos: ["complementos", "adicionais"],
      },
    ],
  ],
  [
    "Barcas e tigelas",
    [
      {
        nome: "Barca de açaí",
        descricao: "Para dividir. Cinco complementos inclusos.",
        ilustracao: "barca",
        tamanhos: [["Barca", 3800, 5]],
        grupos: ["complementos", "adicionais"],
      },
      {
        nome: "Tigela de açaí",
        descricao: "Açaí na tigela, com quatro complementos inclusos.",
        ilustracao: "tigela",
        tamanhos: [["500 ml", 2000, 4]],
        grupos: ["complementos", "adicionais"],
      },
    ],
  ],
  [
    "Prontos da casa",
    [
      {
        nome: "Clássico",
        descricao: "Açaí com banana, granola e leite condensado.",
        ilustracao: "copo",
        tamanhos: [
          ["300 ml", 1600, 0],
          ["500 ml", 2100, 0],
        ],
        grupos: ["adicionais"],
      },
      {
        nome: "Frutas da estação",
        descricao: "Açaí com morango, kiwi, banana e mel.",
        ilustracao: "copo",
        tamanhos: [
          ["300 ml", 1800, 0],
          ["500 ml", 2300, 0],
        ],
        grupos: ["adicionais"],
      },
    ],
  ],
  [
    "Bebidas",
    [
      {
        nome: "Vitamina de açaí",
        descricao: "Açaí batido com leite e banana.",
        ilustracao: "vitamina",
        tamanhos: [["400 ml", 1500, 0]],
        grupos: [],
      },
      {
        nome: "Água mineral",
        descricao: "Garrafa de 500 ml.",
        ilustracao: "garrafa",
        tamanhos: [["500 ml", 400, 0]],
        grupos: [],
      },
    ],
  ],
];

/** Cria a loja inicial. Não faz nada se a configuração já existir. */
export async function semear(db: Banco): Promise<void> {
  await db.transaction(async (tx) => {
    const existente = await tx.select({ id: t.configuracao.id }).from(t.configuracao);
    if (existente.length > 0) return;

    await tx.insert(t.configuracao).values({
      id: 1,
      nome: "Rodrigo Açaí",
      descricao: "Açaí montado do seu jeito, para entrega ou retirada.",
      whatsapp: normalizarTelefone(process.env.STORE_WHATSAPP ?? "") ?? "",
      horarios: Array.from({ length: 7 }, () => [{ abre: "14:00", fecha: "22:00" }]),
      pagamentos: { pix: true, dinheiro: true, debito: true, credito: true },
      taxaFixa: 400,
    });

    const inserirGrupo = async (
      nome: string,
      tipo: "complemento" | "adicional",
      maximo: number,
      ordem: number,
      lista: Opcao[],
    ) => {
      const [grupo] = await tx
        .insert(t.grupos)
        .values({ nome, tipo, maximo, maxPorOpcao: 2, ordem })
        .returning({ id: t.grupos.id });
      await tx
        .insert(t.opcoes)
        .values(lista.map(([nome, preco, cor], i) => ({ grupoId: grupo.id, nome, preco, cor, ordem: i })));
      return grupo.id;
    };
    const idsGrupos = {
      complementos: await inserirGrupo("Complementos", "complemento", 10, 0, COMPLEMENTOS),
      adicionais: await inserirGrupo("Adicionais", "adicional", 6, 1, ADICIONAIS),
    };

    for (const [ordem, [nomeCategoria, lista]] of CARDAPIO.entries()) {
      const [categoria] = await tx
        .insert(t.categorias)
        .values({ nome: nomeCategoria, ordem })
        .returning({ id: t.categorias.id });
      for (const [i, p] of lista.entries()) {
        const [produto] = await tx
          .insert(t.produtos)
          .values({
            categoriaId: categoria.id,
            nome: p.nome,
            descricao: p.descricao,
            ilustracao: p.ilustracao,
            destaque: p.destaque ?? false,
            ordem: i,
          })
          .returning({ id: t.produtos.id });
        await tx.insert(t.tamanhos).values(
          p.tamanhos.map(([nome, preco, gratis], j) => ({ produtoId: produto.id, nome, preco, gratis, ordem: j })),
        );
        if (p.grupos.length > 0) {
          await tx
            .insert(t.produtoGrupos)
            .values(p.grupos.map((g, j) => ({ produtoId: produto.id, grupoId: idsGrupos[g], ordem: j })));
        }
      }
    }
  });
}
