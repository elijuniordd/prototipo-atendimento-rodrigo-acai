import { randomUUID } from 'node:crypto';
import { limparTelefone } from '../compartilhado/formato.js';
import { PAGAMENTOS } from '../compartilhado/pedido.js';
import { ErroHttp } from './seguranca.js';

const falha = (mensagem) => { throw new ErroHttp(400, mensagem); };

export function texto(valor, nome, { max = 120, obrigatorio = false } = {}) {
  const t = String(valor ?? '').trim().slice(0, max);
  if (obrigatorio && !t) falha(`Preencha ${nome}.`);
  return t;
}
export function inteiro(valor, nome, { min = 0, max = 10_000_000 } = {}) {
  const n = Number(valor ?? 0);
  if (!Number.isInteger(n) || n < min || n > max) falha(`Confira o valor de ${nome}.`);
  return n;
}
const lista = (valor, max = 100) => (Array.isArray(valor) ? valor.slice(0, max) : []);
const idOuNovo = (id) => (typeof id === 'string' && /^[\w-]{1,60}$/.test(id) ? id : randomUUID());

export function telefone(valor) {
  return limparTelefone(valor) ?? falha('Confira o telefone: use DDD e número.');
}

export function endereco(e) {
  return {
    id: idOuNovo(e?.id),
    rua: texto(e?.rua, 'a rua', { obrigatorio: true }),
    numero: texto(e?.numero, 'o número da casa', { max: 12, obrigatorio: true }),
    bairro: texto(e?.bairro, 'o bairro', { max: 80, obrigatorio: true }),
    complemento: texto(e?.complemento, 'o complemento'),
    referencia: texto(e?.referencia, 'a referência'),
  };
}

const FUSOS = ['America/Sao_Paulo', 'America/Manaus', 'America/Cuiaba', 'America/Rio_Branco', 'America/Noronha'];
const hora = (h) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : falha('Confira os horários de funcionamento.'));

export function loja(d) {
  const horarios = lista(d?.horarios, 7);
  if (horarios.length !== 7) falha('Preencha os horários dos 7 dias.');
  const pagamentos = lista(d.pagamentos).filter((p) => Object.hasOwn(PAGAMENTOS, p));
  if (!pagamentos.length) falha('Escolha pelo menos uma forma de pagamento.');
  if (!d.entrega && !d.retirada) falha('Deixe ligada a entrega, a retirada ou as duas.');
  return {
    nome: texto(d.nome, 'o nome da loja', { max: 60, obrigatorio: true }),
    descricao: texto(d.descricao, 'a descrição', { max: 160 }),
    whatsapp: d.whatsapp ? limparTelefone(d.whatsapp) ?? falha('Confira o WhatsApp da loja: use DDD e número.') : '',
    endereco: texto(d.endereco, 'o endereço', { max: 200 }),
    fuso: FUSOS.includes(d.fuso) ? d.fuso : FUSOS[0],
    pausada: !!d.pausada,
    horarios: horarios.map((h) => ({ aberto: !!h.aberto, abre: hora(h.abre), fecha: hora(h.fecha) })),
    entrega: !!d.entrega,
    retirada: !!d.retirada,
    tempoEntrega: texto(d.tempoEntrega, 'o tempo de entrega', { max: 30 }),
    tempoRetirada: texto(d.tempoRetirada, 'o tempo de retirada', { max: 30 }),
    pedidoMinimo: inteiro(d.pedidoMinimo, 'pedido mínimo'),
    freteGratisAcima: inteiro(d.freteGratisAcima, 'entrega grátis'),
    taxaPadrao: inteiro(d.taxaPadrao, 'taxa de entrega'),
    atendeOutrosBairros: !!d.atendeOutrosBairros,
    bairros: lista(d.bairros, 200).map((b) => ({
      nome: texto(b.nome, 'o nome do bairro', { max: 80, obrigatorio: true }), taxa: inteiro(b.taxa, 'taxa do bairro'),
    })),
    pagamentos,
    chavePix: texto(d.chavePix, 'a chave Pix', { max: 100 }),
  };
}

const ILUSTRACOES = ['copo', 'barca', 'vitamina', 'garrafa'];

export const catalogo = {
  categoria: (d) => ({ nome: texto(d.nome, 'o nome da categoria', { max: 40, obrigatorio: true }) }),

  produto: (d, atual) => {
    const categoriaId = String(d.categoriaId ?? '');
    if (!atual.categorias.some((c) => c.id === categoriaId)) falha('Escolha a categoria do produto.');
    return {
      categoriaId,
      nome: texto(d.nome, 'o nome do produto', { max: 80, obrigatorio: true }),
      descricao: texto(d.descricao, 'a descrição', { max: 240 }),
      preco: inteiro(d.preco, 'preço'),
      ativo: !!d.ativo,
      destaque: !!d.destaque,
      ilustracao: ILUSTRACOES.includes(d.ilustracao) ? d.ilustracao : 'copo',
      imagem: typeof d.imagem === 'string' && /^[\w-]{1,60}$/.test(d.imagem) ? d.imagem : null,
      tamanhos: lista(d.tamanhos, 12).map((t) => ({
        id: idOuNovo(t.id),
        nome: texto(t.nome, 'o nome do tamanho', { max: 30, obrigatorio: true }),
        preco: inteiro(t.preco, 'preço do tamanho'),
        inclusos: inteiro(t.inclusos, 'complementos inclusos', { max: 50 }),
      })),
      grupos: lista(d.grupos).filter((id) => atual.grupos.some((g) => g.id === id)),
    };
  },

  grupo: (d) => {
    const min = inteiro(d.min, 'mínimo', { max: 50 });
    const max = inteiro(d.max, 'máximo', { max: 50 });
    if (!d.porTamanho && max && min > max) falha('O mínimo não pode ser maior que o máximo.');
    const opcoes = lista(d.opcoes).map((o) => ({
      id: idOuNovo(o.id),
      nome: texto(o.nome, 'o nome da opção', { max: 50, obrigatorio: true }),
      preco: inteiro(o.preco, 'preço da opção'),
      ativo: !!o.ativo,
    }));
    return { nome: texto(d.nome, 'o nome do grupo', { max: 40, obrigatorio: true }), min, max, porTamanho: !!d.porTamanho, opcoes };
  },

  cupom: (d, atual, id) => {
    const codigo = texto(d.codigo, 'o código', { max: 20, obrigatorio: true }).toUpperCase().replace(/\s/g, '');
    if (atual.cupons.some((c) => c.codigo === codigo && c.id !== id)) falha('Já existe um cupom com esse código.');
    const tipo = ['percentual', 'valor', 'frete'].includes(d.tipo) ? d.tipo : 'percentual';
    return {
      codigo, tipo,
      valor: tipo === 'frete' ? 0 : inteiro(d.valor, 'desconto', { min: 1, max: tipo === 'percentual' ? 100 : undefined }),
      minimo: inteiro(d.minimo, 'pedido mínimo do cupom'),
      validade: /^\d{4}-\d{2}-\d{2}$/.test(d.validade) ? d.validade : null,
      primeiraCompra: !!d.primeiraCompra,
      ativo: !!d.ativo,
    };
  },
};
