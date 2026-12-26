import { describe, expect, it } from "vitest";
import { calcularDesconto, calcularItem, validarItem } from "@/lib/preco";
import type { ItemCarrinho, Produto } from "@/lib/tipos";

const opcao = (id: number, preco: number) => ({ id, nome: `Opção ${id}`, preco, cor: "#000000", disponivel: true });
const produto: Produto = {
  id: 1,
  nome: "Açaí",
  descricao: "",
  imagemUrl: null,
  ilustracao: "copo",
  destaque: false,
  disponivel: true,
  tamanhos: [{ id: 10, nome: "300 ml", preco: 1400, gratis: 2, disponivel: true }],
  grupos: [
    {
      id: 1,
      nome: "Complementos",
      tipo: "complemento",
      minimo: 1,
      maximo: 5,
      maxPorOpcao: 2,
      ordem: 0,
      opcoes: [opcao(1, 200), opcao(2, 400), opcao(3, 300)],
    },
    { id: 2, nome: "Adicionais", tipo: "adicional", minimo: 0, maximo: 2, maxPorOpcao: 1, ordem: 1, opcoes: [opcao(4, 500)] },
  ],
};
const item = (opcoes: [number, number][], quantidade = 1): ItemCarrinho => ({
  produtoId: 1,
  tamanhoId: 10,
  quantidade,
  opcoes: opcoes.map(([opcaoId, q]) => ({ opcaoId, quantidade: q })),
});

describe("preço", () => {
  it("abate as unidades grátis mais caras, em qualquer ordem de escolha", () => {
    const a = calcularItem(produto, item([[1, 2], [2, 1], [4, 1]]));
    const b = calcularItem(produto, item([[4, 1], [2, 1], [1, 2]]));
    // grátis: a de 400 e uma de 200; cobra 200 + 500
    expect(a.precoUnitario).toBe(1400 + 200 + 500);
    expect(b.precoUnitario).toBe(a.precoUnitario);
    expect(a.complementos.find((l) => l.opcaoId === 1)).toMatchObject({ gratis: 1, preco: 200 });
  });

  it("multiplica pela quantidade", () => {
    expect(calcularItem(produto, item([[1, 1]], 3)).total).toBe(4200);
  });

  it("aponta problemas de escolha", () => {
    expect(validarItem(produto, item([[1, 1]]))).toBeNull();
    expect(validarItem(produto, item([]))).toMatch(/pelo menos/);
    expect(validarItem(produto, item([[1, 3]]))).toMatch(/no máximo 2/);
    expect(validarItem(produto, item([[1, 2], [2, 2], [3, 2]]))).toMatch(/no máximo 5/);
    expect(validarItem(produto, item([[99, 1]]))).toMatch(/não faz parte/);
    expect(validarItem(produto, item([[1, 1]], 51))).toMatch(/entre 1 e 50/);
  });

  it("limita o desconto ao subtotal", () => {
    expect(calcularDesconto({ tipo: "percentual", valor: 10 }, 1555)).toBe(156);
    expect(calcularDesconto({ tipo: "valor", valor: 5000 }, 1400)).toBe(1400);
  });
});
