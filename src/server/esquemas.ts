import { z } from "zod";
import { fusoValido } from "@/lib/horario";
import { TAMANHO_MAXIMO_CHAVE } from "@/lib/pix";
import { QUANTIDADE_MAXIMA } from "@/lib/preco";
import { STATUS } from "@/lib/status";
import { normalizarTelefone } from "@/lib/telefone";
import type {
  Configuracao,
  DadosBairro,
  DadosCategoria,
  DadosCupom,
  DadosEndereco,
  DadosGrupo,
  DadosProduto,
  NovoPedido,
  StatusPedido,
} from "@/lib/tipos";

z.config(z.locales.pt());

const texto = (max: number) => z.string().trim().max(max, `Use no máximo ${max} caracteres.`);
const obrigatorio = (max: number) => texto(max).min(1, "Preencha este campo.");
const id = z.int().positive().max(2_147_483_647);
const centavos = z.int().min(0).max(10_000_000);
const ordem = z.int().min(0).max(10_000);
const dia = z.iso.date("Data inválida.");
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use o formato HH:MM.");
const pagamento = z.enum(["pix", "dinheiro", "debito", "credito"]);
const status = z.enum(STATUS as [StatusPedido, ...StatusPedido[]]);

const nome = obrigatorio(60).min(2, "Informe o nome.");
const telefone = texto(30).transform((valor, ctx) => {
  const normalizado = normalizarTelefone(valor);
  if (!normalizado) {
    ctx.addIssue({ code: "custom", message: "Informe um telefone válido com DDD." });
    return z.NEVER;
  }
  return normalizado;
});

export const endereco: z.ZodType<DadosEndereco> = z.object({
  rua: obrigatorio(120),
  numero: obrigatorio(20),
  bairro: texto(80).default(""),
  bairroId: id.nullish(),
  complemento: texto(80).default(""),
  referencia: texto(120).default(""),
});

export const entrar = z.object({ telefone, nome });
export const eu = z.object({ nome });
export const cupomConsulta = z.object({ codigo: obrigatorio(30), subtotal: centavos });

export const novoPedido: z.ZodType<NovoPedido> = z.object({
  chave: z.string().min(8).max(100),
  itens: z
    .array(
      z.object({
        produtoId: id,
        tamanhoId: id,
        quantidade: z.int().min(1).max(QUANTIDADE_MAXIMA),
        opcoes: z.array(z.object({ opcaoId: id, quantidade: z.int().min(1).max(QUANTIDADE_MAXIMA) })).max(40),
        observacao: texto(200).optional(),
      }),
    )
    .min(1, "O carrinho está vazio.")
    .max(30),
  tipo: z.enum(["entrega", "retirada"]),
  enderecoId: id.optional(),
  endereco: endereco.optional(),
  pagamento,
  trocoPara: centavos.nullish(),
  cupom: texto(30).nullish(),
  observacao: texto(300).optional(),
  totalEsperado: z.int().min(0),
});

export const senhaEntrar = z.object({ senha: obrigatorio(200) });
export const senhaTroca = z.object({
  senhaAtual: z.string().min(1).max(200),
  novaSenha: z.string().min(8, "Use pelo menos 8 caracteres.").max(200),
});
export const trocaStatus = z.object({ statusAtual: status, status, motivo: texto(200).optional() });
export const filtroDia = z.object({ dia: dia.optional() });
export const filtroPeriodo = z.object({ de: dia.optional(), ate: dia.optional() });
export const disponibilidade = z.object({ disponivel: z.boolean() });

const intervaloHorario = z
  .object({ abre: hora, fecha: hora })
  .refine((i) => i.abre !== i.fecha, { message: "Abertura e fechamento não podem ser iguais.", path: ["fecha"] });

export const configuracao: z.ZodType<Configuracao> = z
  .object({
    nome: obrigatorio(60),
    descricao: texto(300),
    whatsapp: z.union([z.literal(""), telefone]),
    endereco: texto(200),
    fuso: z.string().refine(fusoValido, "Fuso horário inválido."),
    horarios: z.array(z.array(intervaloHorario).max(4)).length(7),
    pausada: z.boolean(),
    mensagemPausa: texto(200),
    aceitaEntrega: z.boolean(),
    aceitaRetirada: z.boolean(),
    taxaModo: z.enum(["fixa", "bairro"]),
    taxaFixa: centavos,
    pedidoMinimo: centavos,
    tempoEntregaMin: z.int().min(0).max(600),
    tempoEntregaMax: z.int().min(0).max(600),
    tempoRetiradaMin: z.int().min(0).max(600),
    tempoRetiradaMax: z.int().min(0).max(600),
    pagamentos: z.object({ pix: z.boolean(), dinheiro: z.boolean(), debito: z.boolean(), credito: z.boolean() }),
    pixChave: texto(TAMANHO_MAXIMO_CHAVE),
    pixNome: texto(60),
    pixCidade: texto(60),
  })
  .superRefine((c, ctx) => {
    const erro = (campo: string, message: string) => ctx.addIssue({ code: "custom", path: [campo], message });
    if (c.tempoEntregaMax < c.tempoEntregaMin) erro("tempoEntregaMax", "Deve ser maior que o mínimo.");
    if (c.tempoRetiradaMax < c.tempoRetiradaMin) erro("tempoRetiradaMax", "Deve ser maior que o mínimo.");
    if (c.pixChave && !c.pixNome) erro("pixNome", "Informe o nome de quem recebe o Pix.");
    if (c.pixChave && !c.pixCidade) erro("pixCidade", "Informe a cidade.");
  });

export const categoria: z.ZodType<DadosCategoria> = z.object({
  nome: obrigatorio(60),
  ordem: ordem.default(0),
  ativa: z.boolean().default(true),
});

export const produto: z.ZodType<DadosProduto> = z.object({
  categoriaId: id,
  nome: obrigatorio(80),
  descricao: texto(300).default(""),
  imagemId: z.string().max(64).nullable().default(null),
  ilustracao: z.enum(["copo", "barca", "tigela", "vitamina", "garrafa"]).default("copo"),
  destaque: z.boolean().default(false),
  disponivel: z.boolean().default(true),
  ordem: ordem.default(0),
  tamanhos: z
    .array(
      z.object({
        id: id.optional(),
        nome: obrigatorio(40),
        preco: centavos,
        gratis: z.int().min(0).max(30),
        disponivel: z.boolean().default(true),
      }),
    )
    .min(1, "Cadastre ao menos um tamanho.")
    .max(10),
  grupoIds: z.array(id).max(10),
});

export const grupo: z.ZodType<DadosGrupo> = z
  .object({
    nome: obrigatorio(60),
    tipo: z.enum(["complemento", "adicional"]),
    minimo: z.int().min(0).max(30),
    maximo: z.int().min(1).max(30),
    maxPorOpcao: z.int().min(1).max(30),
    ordem: ordem.default(0),
    opcoes: z
      .array(
        z.object({
          id: id.optional(),
          nome: obrigatorio(60),
          preco: centavos,
          cor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida."),
          disponivel: z.boolean().default(true),
        }),
      )
      .min(1, "Cadastre ao menos uma opção.")
      .max(60),
  })
  .refine((g) => g.minimo <= g.maximo, { message: "O mínimo passa do máximo.", path: ["minimo"] });

export const bairro: z.ZodType<DadosBairro> = z.object({
  nome: obrigatorio(80),
  taxa: centavos,
  ativo: z.boolean().default(true),
});

export const cupom: z.ZodType<DadosCupom> = z
  .object({
    codigo: obrigatorio(30).regex(/^[A-Za-z0-9_-]+$/, "Use só letras, números, - e _."),
    tipo: z.enum(["percentual", "valor"]),
    valor: z.int().min(1).max(10_000_000),
    minimo: centavos.default(0),
    validade: dia.nullable().default(null),
    limiteUsos: z.int().min(1).max(1_000_000).nullable().default(null),
    ativo: z.boolean().default(true),
  })
  .refine((c) => c.tipo !== "percentual" || c.valor <= 100, { message: "O máximo é 100%.", path: ["valor"] });
