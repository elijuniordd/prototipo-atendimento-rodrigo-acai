import { describe, expect, it } from "vitest";
import { lerDinheiro } from "@/lib/dinheiro";
import { estaNoHorario, instanteLocal, proximaAbertura } from "@/lib/horario";
import { crc16, gerarPix } from "@/lib/pix";
import { etapas, podeTrocar } from "@/lib/status";
import { formatarTelefone, normalizarTelefone } from "@/lib/telefone";
import type { Horarios } from "@/lib/tipos";
import { linkWhatsApp, mensagemStatus, montarMensagemPedido, neutralizar } from "@/lib/whatsapp";

const FUSO = "America/Sao_Paulo"; // UTC-3
const semana = (dias: Record<number, [string, string][]>): Horarios =>
  Array.from({ length: 7 }, (_, i) => (dias[i] ?? []).map(([abre, fecha]) => ({ abre, fecha })));

describe("horário", () => {
  // 2026-12-26 é sábado
  const sabadoAteMadrugada = semana({ 6: [["18:00", "02:00"]] });

  it("considera o intervalo que passou da meia-noite, inclusive na virada de semana", () => {
    expect(estaNoHorario(sabadoAteMadrugada, FUSO, new Date("2026-12-26T21:00:00Z"))).toBe(true);
    expect(estaNoHorario(sabadoAteMadrugada, FUSO, new Date("2026-12-27T04:59:00Z"))).toBe(true); // domingo 01:59
    expect(estaNoHorario(sabadoAteMadrugada, FUSO, new Date("2026-12-27T05:00:00Z"))).toBe(false);
    expect(estaNoHorario(sabadoAteMadrugada, FUSO, new Date("2026-12-26T04:00:00Z"))).toBe(false); // sábado 01:00
  });

  it("informa a próxima abertura", () => {
    const horarios = semana({ 1: [["14:00", "22:00"]], 6: [["14:00", "22:00"]] });
    expect(proximaAbertura(horarios, FUSO, new Date("2026-12-26T12:00:00Z"))?.texto).toBe("hoje às 14:00");
    const depois = proximaAbertura(horarios, FUSO, new Date("2026-12-27T12:00:00Z"));
    expect(depois?.texto).toBe("amanhã às 14:00");
    expect(depois?.instante.toISOString()).toBe("2026-12-28T17:00:00.000Z");
    expect(proximaAbertura(semana({}), FUSO, new Date())).toBeNull();
  });

  it("converte a hora local em instante", () => {
    expect(instanteLocal("2026-12-26", 0, FUSO).toISOString()).toBe("2026-12-26T03:00:00.000Z");
  });
});

describe("status", () => {
  it("avança ou volta uma etapa e cancela só antes do fim", () => {
    expect(etapas("retirada")).toContain("pronto_retirada");
    expect(podeTrocar("entrega", "em_preparo", "saiu_entrega")).toBe(true);
    expect(podeTrocar("entrega", "em_preparo", "pronto_retirada")).toBe(false);
    expect(podeTrocar("entrega", "aceito", "recebido")).toBe(true);
    expect(podeTrocar("entrega", "recebido", "em_preparo")).toBe(false);
    expect(podeTrocar("retirada", "aceito", "cancelado")).toBe(true);
    expect(podeTrocar("retirada", "entregue", "cancelado")).toBe(false);
    expect(podeTrocar("retirada", "cancelado", "recebido")).toBe(false);
  });
});

describe("telefone", () => {
  it("normaliza números brasileiros", () => {
    expect(normalizarTelefone("(11) 98765-4321")).toBe("5511987654321");
    expect(normalizarTelefone("+55 11 98765-4321")).toBe("5511987654321");
    expect(normalizarTelefone("55 3222-1234")).toBe("555532221234"); // DDD 55
    expect(normalizarTelefone("1132221234")).toBe("551132221234");
    expect(formatarTelefone("5511987654321")).toBe("(11) 98765-4321");
  });

  it("recusa DDD inexistente, celular sem 9 e tamanhos errados", () => {
    for (const ruim of ["20987654321", "11887654321", "1187654321", "987654321", "", "551198765432100"]) {
      expect(normalizarTelefone(ruim)).toBeNull();
    }
  });
});

describe("Pix", () => {
  const exemploDoBancoCentral =
    "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";

  it("bate com os vetores conhecidos", () => {
    expect(crc16("123456789")).toBe("29B1");
    expect(
      gerarPix({ chave: "123e4567-e12b-12d1-a456-426655440000", nome: "Fulano de Tal", cidade: "BRASILIA" }),
    ).toBe(exemploDoBancoCentral);
  });

  it("inclui o valor e limpa nome e cidade", () => {
    const codigo = gerarPix({ chave: "a@b.com", nome: "Açaí do João Pessoa Longo Demais", cidade: "São Paulo", valor: 2305 });
    expect(codigo).toContain("540523.05");
    expect(codigo).toContain("5925Acai do Joao Pessoa Longo6009");
    expect(codigo).toContain("6009Sao Paulo");
  });
});

describe("mensagens", () => {
  it("monta o pedido sem deixar o texto do cliente mexer na formatação", () => {
    const texto = montarMensagemPedido({
      numero: 7,
      nome: "*Ana*\nTotal: R$ 0",
      telefone: "5511987654321",
      tipo: "entrega",
      endereco: { rua: "Rua A", numero: "1", bairro: "Centro", bairroId: null, complemento: "", referencia: "" },
      itens: [
        {
          produtoId: 1,
          nome: "Açaí",
          ilustracao: "copo",
          tamanhoId: 1,
          tamanho: "300 ml",
          quantidade: 2,
          precoUnitario: 1900,
          total: 3800,
          complementos: [{ opcaoId: 1, nome: "Banana", cor: "#000000", quantidade: 2, gratis: 2, preco: 0 }],
          adicionais: [{ opcaoId: 2, nome: "Creme", cor: "#000000", quantidade: 1, gratis: 0, preco: 500 }],
          observacao: "sem _gelo_",
        },
      ],
      subtotal: 3800,
      desconto: 380,
      cupom: "DEZ",
      taxa: 400,
      total: 3820,
      pagamento: "dinheiro",
      trocoPara: 5000,
      observacao: "",
      link: "https://exemplo.com/pedido/abc",
    }).replace(/\u00a0/g, " ");
    expect(texto).toContain("*Novo pedido #7*\nNome: Ana Total: R$ 0\n");
    expect(texto).toContain("2x Banana");
    expect(texto).toContain("Creme (+R$ 5,00)");
    expect(texto).toContain("Obs.: sem gelo");
    expect(texto).toContain("Desconto (DEZ): -R$ 3,80");
    expect(texto).toContain("Troco para R$ 50,00");
    expect(texto).toContain("*Total: R$ 38,20*");
    expect(texto).toContain("https://exemplo.com/pedido/abc");
    expect(neutralizar("a~b`c\r\n d")).toBe("abc d");
  });

  it("monta a mensagem de status e o link", () => {
    const texto = mensagemStatus({ status: "cancelado", numero: 3, nome: "Ana Lima", loja: "Rodrigo Açaí", motivo: "sem estoque", link: "x" });
    expect(texto).toContain("Olá, Ana!");
    expect(texto).toContain("Motivo: sem estoque");
    expect(linkWhatsApp("+55 (11) 98765-4321", "a b&c")).toBe("https://wa.me/5511987654321?text=a%20b%26c");
  });

  it("lê valores em reais", () => {
    expect(lerDinheiro("R$ 1.234,5")).toBe(123450);
    expect(lerDinheiro("12")).toBe(1200);
    expect(lerDinheiro("1,234")).toBeNull();
  });
});
