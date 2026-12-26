import { beforeEach, describe, expect, it } from "vitest";
import type { NovoPedido } from "@/lib/tipos";
import {
  assinarSessaoCliente,
  entrarPainel,
  exigirPainel,
  hashAparelho,
  lerSessaoCliente,
  trocarSenha,
  type SessaoCliente,
} from "@/server/auth";
import {
  excluirProduto,
  lerCardapio,
  listarCategorias,
  listarGrupos,
  listarProdutos,
  salvarGrupo,
  salvarProduto,
} from "@/server/cardapio";
import { entrar, listarEnderecos } from "@/server/clientes";
import { criarPglite, type Banco } from "@/server/db";
import { comLimiteDeSenha, limitar } from "@/server/limite";
import { lerConfiguracao, lerLoja, salvarConfiguracao } from "@/server/loja";
import { listarCupons, mudarStatus, pedidosDoDia, resumo, salvarBairro, salvarCupom } from "@/server/painel";
import { criarPedido, lerPedido } from "@/server/pedidos";

const SITE = "https://exemplo.com";
const ABERTA = new Date("2026-12-26T18:00:00Z"); // 15:00 em São Paulo
const FECHADA = new Date("2026-12-26T09:00:00Z");

let db: Banco;

beforeEach(async () => {
  db = await criarPglite();
});

async function cliente(telefone = "5511987654321", aparelho = "aparelho-um"): Promise<SessaoCliente> {
  const id = await entrar(db, { telefone, nome: "Ana Lima", hash: hashAparelho(aparelho) });
  const sessao = await lerSessaoCliente(db, assinarSessaoCliente(id), aparelho);
  if (!sessao) throw new Error("sem sessão");
  return sessao;
}

/** Um açaí de 300 ml sem complementos (R$ 14) com entrega (R$ 4). */
async function pedidoBase(extra: Partial<NovoPedido> = {}): Promise<NovoPedido> {
  const produto = (await lerCardapio(db))[0].produtos[0];
  return {
    chave: "chave-0001",
    itens: [{ produtoId: produto.id, tamanhoId: produto.tamanhos[0].id, quantidade: 1, opcoes: [] }],
    tipo: "entrega",
    endereco: { rua: "Rua A", numero: "10", bairro: "Centro" },
    pagamento: "pix",
    totalEsperado: 1800,
    ...extra,
  };
}

const usosDoCupom = async () => (await listarCupons(db))[0].usos;
const criarCupom = (limiteUsos: number | null) =>
  salvarCupom(db, { codigo: "dez", tipo: "percentual", valor: 10, minimo: 0, validade: null, limiteUsos, ativo: true });

describe("cardápio e loja", () => {
  it("semeia o cardápio e informa se está aberta", async () => {
    const loja = await lerLoja(db, ABERTA);
    expect(loja.aberta).toBe(true);
    expect(loja.categorias.map((c) => c.nome)).toEqual([
      "Monte seu açaí",
      "Barcas e tigelas",
      "Prontos da casa",
      "Bebidas",
    ]);
    expect((await listarCategorias(db)).map((c) => c.totalProdutos)).toEqual([1, 2, 2, 2]);
    const fechada = await lerLoja(db, FECHADA);
    expect(fechada).toMatchObject({ aberta: false, motivoFechada: "horario", proximaAberturaTexto: "hoje às 14:00" });
  });

  it("salvar produto e grupo preserva os ids; produto vendido é arquivado", async () => {
    const [produto] = await listarProdutos(db);
    const { id, imagemUrl: _url, ...dados } = produto;
    await salvarProduto(db, { ...dados, tamanhos: [dados.tamanhos[0], { ...dados.tamanhos[1], preco: 1900 }] }, id);
    const depois = (await listarProdutos(db))[0];
    expect(depois.tamanhos.map((s) => [s.id, s.preco])).toEqual([
      [produto.tamanhos[0].id, 1400],
      [produto.tamanhos[1].id, 1900],
    ]);

    const [grupo] = await listarGrupos(db);
    const { id: grupoId, ...dadosGrupo } = grupo;
    await salvarGrupo(db, { ...dadosGrupo, opcoes: grupo.opcoes.slice(0, 2) }, grupoId);
    expect((await listarGrupos(db))[0].opcoes.map((o) => o.id)).toEqual(grupo.opcoes.slice(0, 2).map((o) => o.id));

    await criarPedido(db, await cliente(), await pedidoBase(), SITE, ABERTA);
    expect(await excluirProduto(db, id)).toEqual({ arquivado: true });
    const outro = (await listarProdutos(db))[0];
    expect(await excluirProduto(db, outro.id)).toEqual({ arquivado: false });
  });
});

describe("criação de pedido", () => {
  it("grava, monta o link do WhatsApp e repete a resposta para a mesma chave", async () => {
    await salvarConfiguracao(db, { ...(await lerConfiguracao(db)), whatsapp: "5511999990000" });
    const sessao = await cliente();
    const pedido = await pedidoBase();
    const primeiro = await criarPedido(db, sessao, pedido, SITE, ABERTA);
    expect(primeiro.total).toBe(1800);
    expect(primeiro.waUrl).toContain("https://wa.me/5511999990000?text=");
    expect(decodeURIComponent(primeiro.waUrl ?? "")).toContain(`${SITE}/pedido/${primeiro.token}`);
    // a repetição devolve o mesmo pedido mesmo com a loja já fechada
    expect(await criarPedido(db, sessao, pedido, SITE, FECHADA)).toEqual(primeiro);
    expect((await pedidosDoDia(db, undefined, SITE, ABERTA)).pedidos).toHaveLength(1);
    expect(await listarEnderecos(db, sessao.aparelhoId)).toHaveLength(1);
  });

  it("não duplica com envios simultâneos da mesma chave, mesmo com cupom de um uso", async () => {
    await criarCupom(1);
    const sessao = await cliente();
    const pedido = await pedidoBase({ cupom: "DEZ", totalEsperado: 1660 });
    const [a, b] = await Promise.all([1, 2].map(() => criarPedido(db, sessao, pedido, SITE, ABERTA)));
    expect(a.token).toBe(b.token);
    expect(await usosDoCupom()).toBe(1);
  });

  it("não passa do limite do cupom em pedidos simultâneos e devolve o uso ao cancelar", async () => {
    await criarCupom(1);
    const sessoes = [await cliente(), await cliente("5511911112222", "aparelho-dois")];
    const pedido = await pedidoBase({ cupom: "dez", totalEsperado: 1660 });
    const resultados = await Promise.allSettled(sessoes.map((s) => criarPedido(db, s, pedido, SITE, ABERTA)));
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(resultados.find((r) => r.status === "rejected")).toMatchObject({ reason: { codigo: "cupom_invalido" } });
    expect(await usosDoCupom()).toBe(1);

    const [feito] = (await pedidosDoDia(db, undefined, SITE, ABERTA)).pedidos;
    await mudarStatus(db, feito.id, { statusAtual: "recebido", status: "cancelado", motivo: "teste" }, SITE, ABERTA);
    expect(await usosDoCupom()).toBe(0);
  });

  it("recusa total adulterado, loja fechada ou pausada, troco curto, mínimo e opção alheia", async () => {
    const sessao = await cliente();
    const tentar = async (extra: Partial<NovoPedido>, agora = ABERTA) =>
      criarPedido(db, sessao, await pedidoBase(extra), SITE, agora);

    await expect(tentar({ totalEsperado: 100 })).rejects.toMatchObject({
      status: 409,
      codigo: "total_mudou",
      campos: { total: "1800" },
    });
    await expect(tentar({}, FECHADA)).rejects.toMatchObject({ codigo: "loja_fechada" });
    await expect(tentar({ pagamento: "dinheiro", trocoPara: 1000 })).rejects.toMatchObject({
      codigo: "troco_insuficiente",
    });
    const base = await pedidoBase();
    await expect(tentar({ itens: [{ ...base.itens[0], opcoes: [{ opcaoId: 9999, quantidade: 1 }] }] })).rejects.toMatchObject(
      { codigo: "item_indisponivel" },
    );
    await expect(tentar({ itens: [{ ...base.itens[0], tamanhoId: 9999 }] })).rejects.toMatchObject({
      codigo: "item_indisponivel",
    });

    const config = await lerConfiguracao(db);
    await salvarConfiguracao(db, { ...config, pedidoMinimo: 1500 });
    await expect(tentar({})).rejects.toMatchObject({ codigo: "pedido_minimo" });
    await salvarConfiguracao(db, { ...config, pausada: true });
    await expect(tentar({})).rejects.toMatchObject({ codigo: "loja_fechada" });
    expect((await pedidosDoDia(db, undefined, SITE, ABERTA)).pedidos).toHaveLength(0);
  });

  it("usa a taxa do bairro escolhido na lista", async () => {
    await salvarConfiguracao(db, { ...(await lerConfiguracao(db)), taxaModo: "bairro" });
    const bairroId = await salvarBairro(db, { nome: "Bairro de Teste", taxa: 700, ativo: true });
    const sessao = await cliente();
    await expect(criarPedido(db, sessao, await pedidoBase(), SITE, ABERTA)).rejects.toMatchObject({
      codigo: "bairro_invalido",
    });
    const criado = await criarPedido(
      db,
      sessao,
      await pedidoBase({ endereco: { rua: "Rua A", numero: "1", bairro: "outro", bairroId }, totalEsperado: 2100 }),
      SITE,
      ABERTA,
    );
    const pedido = await lerPedido(db, criado.token, sessao, SITE);
    expect(pedido.endereco).toMatchObject({ bairro: "Bairro de Teste", bairroId });
    expect(pedido.taxa).toBe(700);
  });
});

describe("privacidade, status e painel", () => {
  it("esconde dados de outro aparelho, mesmo com o mesmo telefone", async () => {
    await salvarConfiguracao(db, {
      ...(await lerConfiguracao(db)),
      whatsapp: "5511999990000",
      pixChave: "pix@exemplo.com",
      pixNome: "Rodrigo",
      pixCidade: "Cidade",
    });
    const dono = await cliente();
    const { token } = await criarPedido(db, dono, await pedidoBase(), SITE, ABERTA);
    const meu = await lerPedido(db, token, dono, SITE);
    expect(meu).toMatchObject({ doAparelho: true, telefone: "5511987654321" });
    expect(meu.pix?.copiaECola).toContain("br.gov.bcb.pix");
    expect(meu.eventos.map((e) => e.status)).toEqual(["recebido"]);

    const outro = await cliente("5511987654321", "aparelho-dois");
    expect(await listarEnderecos(db, outro.aparelhoId)).toEqual([]);
    for (const sessao of [outro, null]) {
      const visto = await lerPedido(db, token, sessao, SITE);
      expect(visto).toMatchObject({ doAparelho: false, telefone: null, endereco: null, waUrl: null, nome: "Ana" });
      expect(JSON.stringify(visto)).not.toContain("Rua A");
    }
    // a sessão não vale sem o cookie do aparelho que a criou
    expect(await lerSessaoCliente(db, assinarSessaoCliente(dono.aparelhoId), "aparelho-dois")).toBeNull();
  });

  it("aceita só uma de duas trocas de status simultâneas e mantém o resumo sem cancelados", async () => {
    const sessao = await cliente();
    await criarPedido(db, sessao, await pedidoBase(), SITE, ABERTA);
    const segundo = await criarPedido(db, sessao, await pedidoBase({ chave: "chave-0002" }), SITE, ABERTA);
    const { pedidos } = await pedidosDoDia(db, undefined, SITE, ABERTA);
    const primeiro = pedidos.find((p) => p.token !== segundo.token)!;

    const trocas = await Promise.allSettled(
      [1, 2].map(() => mudarStatus(db, primeiro.id, { statusAtual: "recebido", status: "aceito" }, SITE, ABERTA)),
    );
    expect(trocas.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(trocas.find((r) => r.status === "rejected")).toMatchObject({ reason: { status: 409 } });

    const outro = pedidos.find((p) => p.token === segundo.token)!;
    await mudarStatus(db, outro.id, { statusAtual: "recebido", status: "cancelado", motivo: "desistiu" }, SITE, ABERTA);
    const numeros = await resumo(db, "2026-12-26", "2026-12-26", ABERTA);
    expect(numeros).toMatchObject({ faturamento: 1800, pedidos: 1, ticketMedio: 1800 });
    expect(numeros.itens).toEqual([{ nome: "Açaí no copo (300 ml)", quantidade: 1, total: 1400 }]);
  });

  it("derruba a sessão antiga do painel ao trocar a senha", async () => {
    process.env.ADMIN_PASSWORD = "senha-inicial";
    const antiga = await entrarPainel(db, "senha-inicial");
    await expect(exigirPainel(db, antiga)).resolves.toBeUndefined();
    await expect(exigirPainel(db, assinarSessaoCliente(1))).rejects.toMatchObject({ status: 401 });
    const nova = await trocarSenha(db, "senha-inicial", "outra-senha-123");
    await expect(exigirPainel(db, antiga)).rejects.toMatchObject({ status: 401 });
    await expect(exigirPainel(db, nova)).resolves.toBeUndefined();
    await expect(entrarPainel(db, "senha-inicial")).rejects.toMatchObject({ codigo: "senha_incorreta" });
    delete process.env.ADMIN_PASSWORD;
  });

  it("limita tentativas por janela", async () => {
    for (let i = 0; i < 3; i++) await limitar(db, "x", 3, 60, ABERTA);
    await expect(limitar(db, "x", 3, 60, ABERTA)).rejects.toMatchObject({ status: 429 });
    await expect(limitar(db, "x", 3, 60, new Date(ABERTA.getTime() + 60_000))).resolves.toBeUndefined();
  });
});

describe("limite do login do painel", () => {
  const AGORA = new Date("2026-12-26T18:00:00Z");
  const tentar = (ip: string, senha: string, agora = AGORA) =>
    comLimiteDeSenha(db, ip, () => entrarPainel(db, senha), agora).then(
      () => "entrou",
      (erro: { codigo: string }) => erro.codigo,
    );
  const contar = (lista: string[], codigo: string) => lista.filter((r) => r === codigo).length;

  it("barra o nono erro do mesmo endereço, inclusive em paralelo", async () => {
    const resultados = await Promise.all(Array.from({ length: 20 }, () => tentar("1.1.1.1", "errada")));
    expect(contar(resultados, "senha_incorreta")).toBe(8);
    expect(contar(resultados, "muitas_tentativas")).toBe(12);
    expect(await tentar("1.1.1.1", "acai123")).toBe("muitas_tentativas");
    expect(await tentar("2.2.2.2", "acai123")).toBe("entrou");
    expect(await tentar("1.1.1.1", "acai123", new Date(AGORA.getTime() + 900_000))).toBe("entrou");
  });

  it("acerto zera a contagem daquele endereço", async () => {
    for (let rodada = 0; rodada < 3; rodada++) {
      for (let i = 0; i < 7; i++) expect(await tentar("1.1.1.1", "errada")).toBe("senha_incorreta");
      expect(await tentar("1.1.1.1", "acai123")).toBe("entrou");
    }
  });

  it("tem teto geral de 100 erros mesmo trocando de endereço, e acertos não contam", async () => {
    for (let i = 0; i < 5; i++) expect(await tentar("9.9.9.9", "acai123")).toBe("entrou");
    const resultados = await Promise.all(Array.from({ length: 120 }, (_, i) => tentar(`10.0.0.${i}`, "errada")));
    expect(contar(resultados, "senha_incorreta")).toBe(100);
    expect(contar(resultados, "muitas_tentativas")).toBe(20);
    expect(await tentar("3.3.3.3", "acai123")).toBe("muitas_tentativas");
    expect(await tentar("geral", "acai123")).toBe("muitas_tentativas");
  });
});
