import { expect, test, type Browser, type Page } from "@playwright/test";
import { SENHA_DO_PAINEL } from "./dados";

const WHATSAPP = "5511912345678";

/** Erros de console e exceções de todas as páginas abertas no teste (inclui violações da CSP). */
let erros: string[] = [];

const vigiar = (pagina: Page) => {
  pagina.on("console", (m) => m.type() === "error" && erros.push(`${pagina.url()}: ${m.text()}`));
  pagina.on("pageerror", (e) => erros.push(`${pagina.url()}: ${e.message}`));
};

test.beforeEach(() => {
  erros = [];
});

test.afterEach(() => {
  expect(erros).toEqual([]);
});

/** Chamada feita pela própria página, com os cookies e a origem dela. */
const chamar = (pagina: Page, caminho: string, metodo = "GET", corpo?: unknown) =>
  pagina.evaluate(
    async ({ caminho, metodo, corpo }) => {
      const r = await fetch(caminho, {
        method: metodo,
        headers: corpo ? { "Content-Type": "application/json" } : {},
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
      return { status: r.status, dados: await r.json() };
    },
    { caminho, metodo, corpo },
  );

async function abrirPainel(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // Conta as batidas do relógio em segundo plano, para provar que o worker roda sob a CSP.
  await contexto.addInitScript(() => {
    const janela = window as unknown as { batidas: number };
    janela.batidas = 0;
    window.Worker = class extends Worker {
      constructor(url: string | URL, opcoes?: WorkerOptions) {
        super(url, opcoes);
        this.addEventListener("message", () => janela.batidas++);
      }
    };
  });
  const pagina = await contexto.newPage();
  vigiar(pagina);
  await pagina.goto("/painel/entrar");
  await pagina.getByLabel("Senha").fill(SENHA_DO_PAINEL);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina.getByRole("heading", { name: "Pedidos de hoje" })).toBeVisible();

  // Loja sempre aberta, para o teste não depender da hora do dia.
  const { dados } = await chamar(pagina, "/api/painel/configuracao");
  const diaInteiro = [
    { abre: "00:00", fecha: "12:00" },
    { abre: "12:00", fecha: "00:00" },
  ];
  const salvo = await chamar(pagina, "/api/painel/configuracao", "PUT", {
    ...dados,
    whatsapp: WHATSAPP,
    horarios: Array.from({ length: 7 }, () => diaInteiro),
    pausada: false,
  });
  expect(salvo.status).toBe(200);
  return pagina;
}

async function abrirCliente(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  // O WhatsApp não é aberto de verdade: a resposta vazia mantém a página onde está.
  await contexto.route("https://wa.me/**", (rota) => rota.fulfill({ status: 204 }));
  const pagina = await contexto.newPage();
  vigiar(pagina);
  return pagina;
}

async function identificar(pagina: Page, nome: string, telefone: string) {
  await pagina.getByLabel("Telefone com DDD").fill(telefone);
  await pagina.getByLabel("Seu nome").fill(nome);
}

async function irParaFinalizar(pagina: Page) {
  await pagina.goto("/carrinho");
  await pagina.getByRole("link", { name: /Continuar/ }).click();
  await expect(pagina.getByRole("heading", { name: "Finalizar pedido" })).toBeVisible();
}

/** Toca em "Enviar" e devolve o número do pedido e o texto que iria para o WhatsApp. */
async function enviarPedido(pagina: Page) {
  const whatsapp = pagina.waitForRequest("https://wa.me/**");
  await pagina.getByRole("button", { name: "Enviar pedido pelo WhatsApp" }).click();
  const url = new URL((await whatsapp).url());
  await expect(pagina).toHaveURL(/\/pedido\//);
  await expect(pagina.getByRole("heading", { level: 1, name: "Recebido" })).toBeVisible();
  const numero = Number((await pagina.getByText(/^Pedido #\d+$/).textContent())!.replace(/\D/g, ""));
  const texto = url.searchParams.get("text")!.replace(/\u00a0/g, " ");
  return { url, numero, texto };
}

async function avancar(painel: Page, cliente: Page, numero: number, acao: string, status: string) {
  const cartao = painel.getByRole("article", { name: new RegExp(`^Pedido ${numero},`) });
  await cartao.getByRole("button", { name: acao }).click();
  // A página do cliente muda sozinha, sem recarregar.
  await expect(cliente.getByRole("heading", { level: 1, name: status })).toBeVisible();
}

test("entrega: monta o açaí, paga em dinheiro com troco e acompanha até a entrega", async ({ browser }) => {
  const painel = await abrirPainel(browser);
  const cliente = await abrirCliente(browser);
  await cliente.goto("/");
  await cliente.evaluate(() => ((window as unknown as { marca: boolean }).marca = true));

  await cliente.getByRole("button", { name: /Açaí no copo/ }).click();
  const folha = cliente.getByRole("dialog", { name: "Açaí no copo" });
  await folha.getByRole("radio", { name: /500 ml/ }).check({ force: true });
  for (const nome of ["Morango", "Uva", "Banana", "Granola", "Creme de avelã"]) {
    await folha.getByRole("button", { name: `Adicionar ${nome}`, exact: true }).click();
  }
  // 500 ml (18) + granola além dos 3 grátis (2) + creme de avelã (5).
  await folha.getByRole("button", { name: /^Adicionar.*R\$\s*25,00/ }).click();

  await irParaFinalizar(cliente);
  await identificar(cliente, "Ana Teste", "(11) 98765-4321");
  await cliente.getByLabel("Rua").fill("Rua das Flores");
  await cliente.getByLabel("Número").fill("10");
  await cliente.getByLabel("Bairro").fill("Centro");
  await cliente.getByRole("radio", { name: "Dinheiro" }).check({ force: true });
  await cliente.getByLabel("Troco para quanto?").fill("50");
  const { url, numero, texto } = await enviarPedido(cliente);

  expect(url.pathname).toBe(`/${WHATSAPP}`);
  for (const trecho of [
    `*Novo pedido #${numero}*`,
    "Nome: Ana Teste",
    "Telefone: (11) 98765-4321",
    "*1x Açaí no copo* (500 ml) - R$ 25,00",
    "Morango",
    "Granola (+R$ 2,00)",
    "Creme de avelã (+R$ 5,00)",
    "Taxa de entrega: R$ 4,00",
    "*Total: R$ 29,00*",
    "Rua das Flores, 10 - Centro",
    "Pagamento: Dinheiro",
    "Troco para R$ 50,00",
    `Acompanhar: ${new URL(cliente.url()).href}`,
  ]) {
    expect(texto).toContain(trecho);
  }

  // O painel recebe sem recarregar.
  const cartao = painel.getByRole("article", { name: `Pedido ${numero}, Ana Teste` });
  await expect(cartao).toBeVisible();
  await expect.poll(() => painel.evaluate(() => (window as unknown as { batidas: number }).batidas)).toBeGreaterThan(0);

  await avancar(painel, cliente, numero, "Aceitar pedido", "Aceito pelo restaurante");
  await avancar(painel, cliente, numero, "Iniciar preparo", "Em preparo");
  await avancar(painel, cliente, numero, "Saiu para entrega", "Saiu para entrega");
  await avancar(painel, cliente, numero, "Marcar como entregue", "Entregue");

  await cliente.goto("/pedidos");
  await expect(cliente.getByText(`#${numero}`)).toBeVisible();
});

test("retirada: o cliente vê que o pedido está pronto", async ({ browser }) => {
  const painel = await abrirPainel(browser);
  const cliente = await abrirCliente(browser);
  await cliente.goto("/");
  await cliente.getByRole("button", { name: /Água mineral/ }).click();
  await cliente.getByRole("dialog").getByRole("button", { name: /^Adicionar.*R\$/ }).click();

  await irParaFinalizar(cliente);
  await identificar(cliente, "Bruno Teste", "(11) 97654-3210");
  await cliente.getByRole("radio", { name: /Retirada/ }).check({ force: true });
  await cliente.getByRole("radio", { name: "Pix" }).check({ force: true });
  const { numero, texto } = await enviarPedido(cliente);
  expect(texto).toContain("*Retirada no balcão*");
  expect(texto).toContain("*Total: R$ 4,00*");
  expect(texto).not.toContain("Taxa de entrega");

  await avancar(painel, cliente, numero, "Aceitar pedido", "Aceito pelo restaurante");
  await avancar(painel, cliente, numero, "Iniciar preparo", "Em preparo");
  await avancar(painel, cliente, numero, "Pronto para retirada", "Pronto para retirada");
});

test("loja pausada bloqueia o envio", async ({ browser }) => {
  const painel = await abrirPainel(browser);
  const cliente = await abrirCliente(browser);
  await cliente.goto("/");
  await cliente.getByRole("button", { name: /Água mineral/ }).click();
  await cliente.getByRole("dialog").getByRole("button", { name: /^Adicionar.*R\$/ }).click();

  await painel.getByRole("button", { name: "Loja aberta" }).click();
  await painel.getByLabel("Mensagem para os clientes").fill("Voltamos em 30 minutos.");
  await painel.getByRole("button", { name: "Pausar pedidos" }).click();
  await expect(painel.getByRole("button", { name: "Loja pausada" })).toBeVisible();

  await irParaFinalizar(cliente);
  await expect(cliente.getByText("Voltamos em 30 minutos.")).toBeVisible();
  await expect(cliente.getByRole("button", { name: "Enviar pedido pelo WhatsApp" })).toBeDisabled();

  // O servidor também recusa, mesmo que a tela seja contornada.
  await chamar(cliente, "/api/entrar", "POST", { nome: "Carla Teste", telefone: "(11) 96543-2109" });
  const { dados: loja } = await chamar(cliente, "/api/loja");
  const agua = loja.categorias
    .flatMap((c: { produtos: { nome: string }[] }) => c.produtos)
    .find((p: { nome: string }) => p.nome === "Água mineral");
  const recusado = await chamar(cliente, "/api/pedidos", "POST", {
    chave: "tentativa-com-loja-pausada",
    itens: [{ produtoId: agua.id, tamanhoId: agua.tamanhos[0].id, quantidade: 1, opcoes: [] }],
    tipo: "retirada",
    pagamento: "pix",
    totalEsperado: 400,
  });
  expect(recusado.dados.erro.codigo).toBe("loja_fechada");
  // O navegador registra a recusa esperada como erro de recurso.
  erros = erros.filter((e) => !e.includes("status of 409"));

  await painel.getByRole("button", { name: "Loja pausada" }).click();
  await painel.getByRole("button", { name: "Retomar pedidos" }).click();
  await expect(painel.getByRole("button", { name: "Loja aberta" })).toBeVisible();
});
