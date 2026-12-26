import assert from 'node:assert/strict';
import test from 'node:test';
import { limparTelefone, mascararTelefone, reais } from '../compartilhado/formato.js';
import { situacaoDaLoja, taxaDoBairro } from '../compartilhado/loja.js';
import { descontoDoCupom, mensagemDoPedido, montarItem, proximoStatus } from '../compartilhado/pedido.js';
import { catalogoInicial, lojaInicial } from '../server/dados-iniciais.js';

const itens = catalogoInicial();
const cardapio = { produtos: itens.filter((i) => i.tipo === 'produto'), grupos: itens.filter((i) => i.tipo === 'grupo') };
const base = { produtoId: 'acai-no-copo', tamanhoId: '300', quantidade: 1, opcoes: {} };

test('telefone: aceita formatos comuns e recusa inválidos', () => {
  assert.equal(limparTelefone('(88) 99999-1234'), '88999991234');
  assert.equal(limparTelefone('+55 88 99999-1234'), '88999991234');
  assert.equal(limparTelefone('088 3521-1234'), '8835211234');
  assert.equal(limparTelefone('55 99999-1234'), '55999991234'); // DDD 55, sem código do país
  for (const ruim of ['', '99999-1234', '(00) 99999-1234', '(88) 19999-1234']) assert.equal(limparTelefone(ruim), null);
  assert.equal(mascararTelefone('88999991234'), '(88) 99999-1234');
});

test('item: soma tamanho e adicionais, e complemento incluso não cobra', () => {
  const i = montarItem(cardapio, { ...base, quantidade: 2, opcoes: { complementos: ['c-banana', 'c-granola'], adicionais: ['a-nutella'] } });
  assert.equal(i.unitario, 1400 + 500);
  assert.equal(i.total, 3800);
});

test('item: respeita o limite de complementos do tamanho e recusa dados estranhos', () => {
  const tres = { complementos: ['c-banana', 'c-granola', 'c-pacoca'] };
  assert.throws(() => montarItem(cardapio, { ...base, opcoes: tres }), /até 2/);
  assert.equal(montarItem(cardapio, { ...base, tamanhoId: '500', opcoes: tres }).total, 1800);
  assert.throws(() => montarItem(cardapio, { ...base, tamanhoId: 'x' }), /tamanho/);
  assert.throws(() => montarItem(cardapio, { ...base, quantidade: -1 }), /Quantidade/);
  assert.throws(() => montarItem(cardapio, { ...base, opcoes: { adicionais: ['nao-existe'] } }), /acabou/);
  assert.throws(() => montarItem(cardapio, { ...base, produtoId: 'x' }), /disponível/);
});

test('horário: aberto, fechado, virada da meia-noite e pausa', () => {
  const loja = lojaInicial('');
  const as = (iso) => situacaoDaLoja(loja, new Date(iso));
  assert.deepEqual(as('2026-01-05T17:00:00Z'), { aberta: true, texto: 'Aberto até 22:00' }); // 14h em Brasília
  assert.equal(as('2026-01-05T15:00:00Z').texto, 'Fechado. Abre hoje às 13:00');
  assert.equal(as('2026-01-06T01:00:00Z').texto, 'Fechado. Abre amanhã às 13:00'); // 22h em ponto
  loja.horarios[1] = { aberto: true, abre: '18:00', fecha: '01:00' }; // segunda
  assert.equal(as('2026-01-06T02:30:00Z').texto, 'Aberto até 01:00'); // 23h30 de segunda
  assert.equal(as('2026-01-06T03:30:00Z').texto, 'Aberto até 01:00'); // 00h30 de terça
  assert.equal(as('2026-01-06T04:00:00Z').aberta, false);
  loja.pausada = true;
  assert.equal(as('2026-01-05T17:00:00Z').aberta, false);
});

test('taxa: bairro da lista ignora acento, fora da lista usa a padrão ou recusa', () => {
  const loja = { ...lojaInicial(''), bairros: [{ nome: 'São José', taxa: 700 }] };
  assert.equal(taxaDoBairro(loja, 'sao jose '), 700);
  assert.equal(taxaDoBairro(loja, 'Centro'), 400);
  assert.equal(taxaDoBairro({ ...loja, atendeOutrosBairros: false }, 'Centro'), null);
});

test('cupom: tipos e condições', () => {
  const c = { ativo: true, tipo: 'percentual', valor: 10, minimo: 0, validade: null, primeiraCompra: false };
  const p = { subtotal: 2000, taxa: 400, hoje: '2026-01-10', primeiraCompra: false };
  assert.equal(descontoDoCupom(c, p), 200);
  assert.equal(descontoDoCupom({ ...c, tipo: 'valor', valor: 9999 }, p), 2000);
  assert.equal(descontoDoCupom({ ...c, tipo: 'frete' }, p), 400);
  assert.equal(descontoDoCupom({ ...c, validade: '2026-01-10' }, p), 200);
  assert.throws(() => descontoDoCupom({ ...c, validade: '2026-01-09' }, p), /venceu/);
  assert.throws(() => descontoDoCupom({ ...c, minimo: 2001 }, p), /a partir/);
  assert.throws(() => descontoDoCupom({ ...c, primeiraCompra: true }, p), /primeira/);
});

test('status: entrega e retirada seguem caminhos próprios', () => {
  assert.equal(proximoStatus({ tipo: 'entrega', status: 'preparo' }), 'saiu');
  assert.equal(proximoStatus({ tipo: 'retirada', status: 'preparo' }), 'pronto');
  assert.equal(proximoStatus({ tipo: 'entrega', status: 'entregue' }), null);
  assert.equal(proximoStatus({ tipo: 'entrega', status: 'cancelado' }), null);
});

test('mensagem do WhatsApp traz itens, total, pagamento e endereço', () => {
  const item = montarItem(cardapio, { ...base, opcoes: { adicionais: ['a-morango'] } });
  const texto = mensagemDoPedido({
    numero: 7, nome: 'Ana', telefone: '88999991234', itens: [item], subtotal: 1800, taxa: 400, desconto: 0, total: 2200,
    tipo: 'entrega', pagamento: 'dinheiro', trocoPara: 5000, observacao: '',
    endereco: { rua: 'Rua A', numero: '10', bairro: 'Centro', complemento: '', referencia: 'Praça' },
  }, { nome: 'Rodrigo Açaí' }, 'https://exemplo.com/pedido/x');
  for (const parte of ['Pedido nº 7', '1x Açaí no copo 300 ml', 'Morango (+R$ 4,00)', 'Total: R$ 22,00', 'troco para R$ 50,00', 'Rua A, 10, Centro', 'Praça', 'https://exemplo.com/pedido/x']) {
    assert.ok(texto.includes(parte), `faltou: ${parte}\n${texto}`);
  }
  assert.equal(reais(123456), 'R$ 1.234,56');
});
