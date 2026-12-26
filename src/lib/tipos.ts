/** Formatos trocados entre a API e as telas. Dinheiro em centavos; datas em ISO 8601 (UTC). */

export type TipoGrupo = "complemento" | "adicional";
export type TipoEntrega = "entrega" | "retirada";
export type Pagamento = "pix" | "dinheiro" | "debito" | "credito";
export type TaxaModo = "fixa" | "bairro";
export type TipoCupom = "percentual" | "valor";
export type StatusPedido =
  | "recebido"
  | "aceito"
  | "em_preparo"
  | "saiu_entrega"
  | "pronto_retirada"
  | "entregue"
  | "cancelado";

/** Chave do desenho usado quando o produto não tem foto. */
export type Ilustracao = "copo" | "barca" | "tigela" | "vitamina" | "garrafa";

export interface Intervalo {
  abre: string; // "HH:MM"
  fecha: string; // "HH:MM"; menor que `abre` atravessa a meia-noite
}
/** Sete listas, uma por dia da semana: índice 0 é domingo. */
export type Horarios = Intervalo[][];

export type FormasPagamento = Record<Pagamento, boolean>;

export interface Faixa {
  min: number;
  max: number;
}

export interface Opcao {
  id: number;
  nome: string;
  preco: number;
  cor: string; // "#RRGGBB"
  disponivel: boolean;
}

export interface Grupo {
  id: number;
  nome: string;
  tipo: TipoGrupo;
  minimo: number;
  maximo: number;
  maxPorOpcao: number;
  ordem: number;
  opcoes: Opcao[];
}

export interface Tamanho {
  id: number;
  nome: string;
  preco: number;
  /** Quantas unidades de complemento já estão inclusas. */
  gratis: number;
  disponivel: boolean;
}

export interface Produto {
  id: number;
  nome: string;
  descricao: string;
  imagemUrl: string | null;
  ilustracao: Ilustracao;
  destaque: boolean;
  disponivel: boolean;
  tamanhos: Tamanho[];
  grupos: Grupo[];
}

export interface Categoria {
  id: number;
  nome: string;
  produtos: Produto[];
}

export interface Bairro {
  id: number;
  nome: string;
  taxa: number;
}

/** GET /api/loja */
export interface Loja {
  nome: string;
  descricao: string;
  whatsapp: string; // só dígitos, com 55; vazio se não configurado
  endereco: string;
  fuso: string;
  horarios: Horarios;
  aberta: boolean;
  motivoFechada: "pausada" | "horario" | null;
  mensagemPausa: string;
  proximaAbertura: string | null;
  proximaAberturaTexto: string | null; // ex.: "amanhã às 14:00"
  aceitaEntrega: boolean;
  aceitaRetirada: boolean;
  taxaModo: TaxaModo;
  taxaFixa: number;
  pedidoMinimo: number;
  tempoEntrega: Faixa;
  tempoRetirada: Faixa;
  pagamentos: Pagamento[];
  bairros: Bairro[];
  categorias: Categoria[];
}

export interface OpcaoEscolhida {
  opcaoId: number;
  quantidade: number;
}

/** Item do carrinho, como é enviado ao servidor. */
export interface ItemCarrinho {
  produtoId: number;
  tamanhoId: number;
  quantidade: number;
  opcoes: OpcaoEscolhida[];
  observacao?: string;
}

export interface LinhaOpcao {
  opcaoId: number;
  nome: string;
  cor: string;
  quantidade: number;
  /** Quantas dessas unidades saíram de graça. */
  gratis: number;
  /** Valor cobrado pela linha, para uma unidade do item. */
  preco: number;
}

/** Item como fica copiado no pedido. */
export interface ItemPedido {
  produtoId: number;
  nome: string;
  ilustracao: Ilustracao;
  tamanhoId: number;
  tamanho: string;
  quantidade: number;
  precoUnitario: number;
  total: number;
  complementos: LinhaOpcao[];
  adicionais: LinhaOpcao[];
  observacao: string;
}

export interface DadosEndereco {
  rua: string;
  numero: string;
  bairro: string;
  /** Obrigatório quando a taxa é por bairro. */
  bairroId?: number | null;
  complemento?: string;
  referencia?: string;
}

export interface Endereco {
  rua: string;
  numero: string;
  bairro: string;
  bairroId: number | null;
  complemento: string;
  referencia: string;
}

export interface EnderecoSalvo extends Endereco {
  id: number;
}

/** GET /api/eu e POST /api/entrar */
export interface Eu {
  cliente: { nome: string; telefone: string } | null;
  enderecos: EnderecoSalvo[];
}

/** POST /api/cupom */
export interface CupomAplicado {
  codigo: string;
  desconto: number;
  descricao: string;
}

/** Corpo de POST /api/pedidos */
export interface NovoPedido {
  /** Chave de idempotência: gere uma por tentativa de compra (crypto.randomUUID()). */
  chave: string;
  itens: ItemCarrinho[];
  tipo: TipoEntrega;
  enderecoId?: number;
  endereco?: DadosEndereco;
  pagamento: Pagamento;
  trocoPara?: number | null;
  cupom?: string | null;
  observacao?: string;
  /** Total mostrado na tela; se divergir, o servidor responde 409 "total_mudou" com campos.total. */
  totalEsperado: number;
}

export interface PedidoCriado {
  token: string;
  numero: number;
  total: number;
  waUrl: string | null;
}

export interface Evento {
  status: StatusPedido;
  em: string;
}

/** Linha de GET /api/pedidos */
export interface PedidoNaLista {
  token: string;
  numero: number;
  status: StatusPedido;
  tipo: TipoEntrega;
  total: number;
  criadoEm: string;
  itens: ItemPedido[];
}

interface PedidoBase extends PedidoNaLista {
  atualizadoEm: string;
  nome: string;
  subtotal: number;
  desconto: number;
  taxa: number;
  cupom: string | null;
  pagamento: Pagamento;
  trocoPara: number | null;
  observacao: string;
  motivoCancelamento: string | null;
  eventos: Evento[];
}

/** GET /api/pedidos/[token] */
export interface PedidoCliente extends PedidoBase {
  /** Falso para quem abriu o link em outro aparelho: telefone, endereço, observação e waUrl vêm vazios. */
  doAparelho: boolean;
  telefone: string | null;
  endereco: Endereco | null;
  loja: { nome: string; whatsapp: string; endereco: string };
  tempo: Faixa;
  pix: { copiaECola: string; chave: string; nome: string } | null;
  waUrl: string | null;
}

export interface PedidoPainel extends PedidoBase {
  id: number;
  telefone: string;
  endereco: Endereco | null;
  /** Abre a conversa com o cliente com a mensagem do status atual. */
  waUrl: string;
}

/** GET /api/painel/pedidos?dia=AAAA-MM-DD */
export interface PedidosDoDia {
  dia: string;
  pedidos: PedidoPainel[];
}

/** GET e PUT /api/painel/configuracao */
export interface Configuracao {
  nome: string;
  descricao: string;
  whatsapp: string;
  endereco: string;
  fuso: string;
  horarios: Horarios;
  pausada: boolean;
  mensagemPausa: string;
  aceitaEntrega: boolean;
  aceitaRetirada: boolean;
  taxaModo: TaxaModo;
  taxaFixa: number;
  pedidoMinimo: number;
  tempoEntregaMin: number;
  tempoEntregaMax: number;
  tempoRetiradaMin: number;
  tempoRetiradaMax: number;
  pagamentos: FormasPagamento;
  pixChave: string;
  pixNome: string;
  pixCidade: string;
}

export interface DadosCategoria {
  nome: string;
  ordem: number;
  ativa: boolean;
}
export interface CategoriaPainel extends DadosCategoria {
  id: number;
  totalProdutos: number;
}

export interface DadosTamanho {
  id?: number;
  nome: string;
  preco: number;
  gratis: number;
  disponivel: boolean;
}
/** A ordem de `tamanhos` e `grupoIds` é a ordem de exibição. */
export interface DadosProduto {
  categoriaId: number;
  nome: string;
  descricao: string;
  imagemId: string | null;
  ilustracao: Ilustracao;
  destaque: boolean;
  disponivel: boolean;
  ordem: number;
  tamanhos: DadosTamanho[];
  grupoIds: number[];
}
export interface ProdutoPainel extends Omit<DadosProduto, "tamanhos"> {
  id: number;
  imagemUrl: string | null;
  tamanhos: Tamanho[];
}

export interface DadosOpcao {
  id?: number;
  nome: string;
  preco: number;
  cor: string;
  disponivel: boolean;
}
/** A ordem de `opcoes` é a ordem de exibição. */
export interface DadosGrupo {
  nome: string;
  tipo: TipoGrupo;
  minimo: number;
  maximo: number;
  maxPorOpcao: number;
  ordem: number;
  opcoes: DadosOpcao[];
}

export interface DadosBairro {
  nome: string;
  taxa: number;
  ativo: boolean;
}
export interface BairroPainel extends DadosBairro {
  id: number;
}

export interface DadosCupom {
  codigo: string;
  tipo: TipoCupom;
  /** Percentual (1 a 100) ou centavos, conforme o tipo. */
  valor: number;
  minimo: number;
  /** "AAAA-MM-DD" (vale até o fim do dia) ou nulo. */
  validade: string | null;
  limiteUsos: number | null;
  ativo: boolean;
}
export interface CupomPainel extends DadosCupom {
  id: number;
  usos: number;
}

/** GET /api/painel/resumo?de=&ate= (pedidos cancelados ficam de fora) */
export interface Resumo {
  de: string;
  ate: string;
  faturamento: number;
  pedidos: number;
  ticketMedio: number;
  porDia: { dia: string; pedidos: number; total: number }[];
  itens: { nome: string; quantidade: number; total: number }[];
  porPagamento: { pagamento: Pagamento; pedidos: number; total: number }[];
}

export interface RespostaErro {
  erro: { codigo: string; mensagem: string; campos?: Record<string, string> };
}
