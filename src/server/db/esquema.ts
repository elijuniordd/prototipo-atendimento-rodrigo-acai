import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import type {
  Endereco,
  FormasPagamento,
  Horarios,
  Ilustracao,
  ItemPedido,
  Pagamento,
  StatusPedido,
  TaxaModo,
  TipoCupom,
  TipoEntrega,
  TipoGrupo,
} from "@/lib/tipos";

const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (valor) => new Uint8Array(valor),
  toDriver: (valor) => Buffer.from(valor),
});

const id = () => integer("id").primaryKey().generatedByDefaultAsIdentity();
const instante = (nome: string) => timestamp(nome, { withTimezone: true, mode: "date" });

export const configuracao = pgTable(
  "configuracao",
  {
    id: integer("id").primaryKey().default(1),
    nome: text("nome").notNull(),
    descricao: text("descricao").notNull().default(""),
    whatsapp: text("whatsapp").notNull().default(""),
    endereco: text("endereco").notNull().default(""),
    fuso: text("fuso").notNull().default("America/Sao_Paulo"),
    horarios: jsonb("horarios").$type<Horarios>().notNull(),
    pausada: boolean("pausada").notNull().default(false),
    mensagemPausa: text("mensagem_pausa").notNull().default(""),
    aceitaEntrega: boolean("aceita_entrega").notNull().default(true),
    aceitaRetirada: boolean("aceita_retirada").notNull().default(true),
    taxaModo: text("taxa_modo").$type<TaxaModo>().notNull().default("fixa"),
    taxaFixa: integer("taxa_fixa").notNull().default(0),
    pedidoMinimo: integer("pedido_minimo").notNull().default(0),
    tempoEntregaMin: integer("tempo_entrega_min").notNull().default(30),
    tempoEntregaMax: integer("tempo_entrega_max").notNull().default(50),
    tempoRetiradaMin: integer("tempo_retirada_min").notNull().default(15),
    tempoRetiradaMax: integer("tempo_retirada_max").notNull().default(25),
    pagamentos: jsonb("pagamentos").$type<FormasPagamento>().notNull(),
    pixChave: text("pix_chave").notNull().default(""),
    pixNome: text("pix_nome").notNull().default(""),
    pixCidade: text("pix_cidade").notNull().default(""),
    senhaHash: text("senha_hash"),
    versaoSessao: integer("versao_sessao").notNull().default(1),
  },
  (t) => [check("configuracao_linha_unica", sql`${t.id} = 1`)],
);

export const bairros = pgTable("bairros", {
  id: id(),
  nome: text("nome").notNull(),
  taxa: integer("taxa").notNull(),
  ativo: boolean("ativo").notNull().default(true),
});

export const categorias = pgTable("categorias", {
  id: id(),
  nome: text("nome").notNull(),
  ordem: integer("ordem").notNull().default(0),
  ativa: boolean("ativa").notNull().default(true),
});

export const imagens = pgTable("imagens", {
  id: text("id").primaryKey(),
  tipo: text("tipo").notNull(),
  dados: bytes("dados").notNull(),
});

export const produtos = pgTable("produtos", {
  id: id(),
  categoriaId: integer("categoria_id").references(() => categorias.id, { onDelete: "set null" }),
  nome: text("nome").notNull(),
  descricao: text("descricao").notNull().default(""),
  imagemId: text("imagem_id").references(() => imagens.id, { onDelete: "set null" }),
  ilustracao: text("ilustracao").$type<Ilustracao>().notNull().default("copo"),
  destaque: boolean("destaque").notNull().default(false),
  disponivel: boolean("disponivel").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  arquivado: boolean("arquivado").notNull().default(false),
});

export const tamanhos = pgTable("tamanhos", {
  id: id(),
  produtoId: integer("produto_id")
    .notNull()
    .references(() => produtos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  preco: integer("preco").notNull(),
  gratis: integer("gratis").notNull().default(0),
  ordem: integer("ordem").notNull().default(0),
  disponivel: boolean("disponivel").notNull().default(true),
});

export const grupos = pgTable("grupos", {
  id: id(),
  nome: text("nome").notNull(),
  tipo: text("tipo").$type<TipoGrupo>().notNull(),
  minimo: integer("minimo").notNull().default(0),
  maximo: integer("maximo").notNull(),
  maxPorOpcao: integer("max_por_opcao").notNull().default(1),
  ordem: integer("ordem").notNull().default(0),
});

export const opcoes = pgTable("opcoes", {
  id: id(),
  grupoId: integer("grupo_id")
    .notNull()
    .references(() => grupos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  preco: integer("preco").notNull(),
  cor: text("cor").notNull(),
  disponivel: boolean("disponivel").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
});

export const produtoGrupos = pgTable(
  "produto_grupos",
  {
    produtoId: integer("produto_id")
      .notNull()
      .references(() => produtos.id, { onDelete: "cascade" }),
    grupoId: integer("grupo_id")
      .notNull()
      .references(() => grupos.id, { onDelete: "cascade" }),
    ordem: integer("ordem").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.produtoId, t.grupoId] })],
);

export const clientes = pgTable("clientes", {
  id: id(),
  telefone: text("telefone").notNull().unique(),
  nome: text("nome").notNull(),
});

export const aparelhos = pgTable(
  "aparelhos",
  {
    id: id(),
    clienteId: integer("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "cascade" }),
    hash: text("hash").notNull(),
    nome: text("nome").notNull(),
  },
  (t) => [unique("aparelhos_cliente_hash").on(t.clienteId, t.hash)],
);

export const enderecos = pgTable("enderecos", {
  id: id(),
  aparelhoId: integer("aparelho_id")
    .notNull()
    .references(() => aparelhos.id, { onDelete: "cascade" }),
  rua: text("rua").notNull(),
  numero: text("numero").notNull(),
  bairro: text("bairro").notNull(),
  bairroId: integer("bairro_id").references(() => bairros.id, { onDelete: "set null" }),
  complemento: text("complemento").notNull().default(""),
  referencia: text("referencia").notNull().default(""),
});

export const cupons = pgTable("cupons", {
  id: id(),
  codigo: text("codigo").notNull().unique(),
  tipo: text("tipo").$type<TipoCupom>().notNull(),
  valor: integer("valor").notNull(),
  minimo: integer("minimo").notNull().default(0),
  validade: instante("validade"),
  limiteUsos: integer("limite_usos"),
  usos: integer("usos").notNull().default(0),
  ativo: boolean("ativo").notNull().default(true),
});

export const pedidos = pgTable(
  "pedidos",
  {
    id: id(),
    numero: integer("numero").notNull().generatedAlwaysAsIdentity().unique(),
    token: text("token").notNull().unique(),
    chave: text("chave_idempotencia").notNull(),
    clienteId: integer("cliente_id")
      .notNull()
      .references(() => clientes.id),
    aparelhoId: integer("aparelho_id")
      .notNull()
      .references(() => aparelhos.id),
    nome: text("nome").notNull(),
    telefone: text("telefone").notNull(),
    tipo: text("tipo").$type<TipoEntrega>().notNull(),
    endereco: jsonb("endereco").$type<Endereco>(),
    itens: jsonb("itens").$type<ItemPedido[]>().notNull(),
    subtotal: integer("subtotal").notNull(),
    desconto: integer("desconto").notNull(),
    taxa: integer("taxa").notNull(),
    total: integer("total").notNull(),
    cupomId: integer("cupom_id").references(() => cupons.id, { onDelete: "set null" }),
    cupom: text("cupom"),
    pagamento: text("pagamento").$type<Pagamento>().notNull(),
    trocoPara: integer("troco_para"),
    observacao: text("observacao").notNull().default(""),
    status: text("status").$type<StatusPedido>().notNull().default("recebido"),
    motivoCancelamento: text("motivo_cancelamento"),
    criadoEm: instante("criado_em").notNull().defaultNow(),
    atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
  },
  (t) => [
    unique("pedidos_aparelho_chave").on(t.aparelhoId, t.chave),
    index("pedidos_criado_em").on(t.criadoEm),
    index("pedidos_status").on(t.status),
  ],
);

export const pedidoEventos = pgTable(
  "pedido_eventos",
  {
    id: id(),
    pedidoId: integer("pedido_id")
      .notNull()
      .references(() => pedidos.id, { onDelete: "cascade" }),
    status: text("status").$type<StatusPedido>().notNull(),
    em: instante("em").notNull().defaultNow(),
  },
  (t) => [index("pedido_eventos_pedido").on(t.pedidoId)],
);

export const tentativas = pgTable(
  "tentativas",
  {
    chave: text("chave").notNull(),
    janela: bigint("janela", { mode: "number" }).notNull(),
    contagem: integer("contagem").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.chave, t.janela] })],
);
