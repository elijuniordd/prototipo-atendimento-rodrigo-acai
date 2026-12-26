import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import { criarApp } from '../server/app.js';
import { abrirBanco } from '../server/banco.js';
import { prepararSenha } from '../server/seguranca.js';

let banco; let servidor; let pasta; let base;

/** Um "navegador": guarda os cookies entre as chamadas. */
function aparelho() {
  const cookies = new Map();
  return async (metodo, caminho, corpo) => {
    const r = await fetch(base + caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: corpo && JSON.stringify(corpo),
    });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); cookies.set(k, v); }
    const tipo = r.headers.get('content-type') ?? '';
    return { status: r.status, corpo: tipo.includes('json') ? await r.json() : await r.arrayBuffer(), headers: r.headers };
  };
}
const endereco = { rua: 'Rua das Flores', numero: '123', bairro: 'Centro', complemento: '', referencia: '' };
const itens = [{ produtoId: 'acai-no-copo', tamanhoId: '500', quantidade: 1, opcoes: { adicionais: ['a-nutella'] }, observacao: '' }];
const pedido = (extra) => ({ itens, tipo: 'entrega', endereco, pagamento: 'pix', totalVisto: 2700, chave: crypto.randomUUID(), ...extra });

const dono = aparelho();
const ana = aparelho();

before(async () => {
  pasta = mkdtempSync(join(tmpdir(), 'loja-'));
  banco = await abrirBanco({ url: `file:${join(pasta, 'teste.db')}`, whatsapp: '' });
  await prepararSenha(banco, 'senha-de-teste');
  servidor = criarApp(banco).listen(0);
  await new Promise((ok) => { servidor.once('listening', ok); });
  base = `http://127.0.0.1:${servidor.address().port}/api`;
  assert.equal((await dono('POST', '/painel/entrar', { senha: 'senha-de-teste' })).status, 200);
  const { corpo } = await dono('GET', '/painel/cardapio');
  const aberta24h = { ...corpo.loja, whatsapp: '(88) 99999-0000', horarios: corpo.loja.horarios.map(() => ({ aberto: true, abre: '00:00', fecha: '00:00' })) };
  assert.equal((await dono('PUT', '/painel/loja', aberta24h)).corpo.whatsapp, '88999990000');
});
after(() => { servidor.close(); servidor.closeAllConnections(); banco.fechar(); rmSync(pasta, { recursive: true, force: true }); });

test('painel é fechado para quem não entrou', async () => {
  const estranho = aparelho();
  for (const [m, c] of [['GET', '/painel/pedidos'], ['GET', '/painel/clientes'], ['PUT', '/painel/loja'], ['DELETE', '/painel/produtos/agua'], ['POST', '/painel/imagens']]) {
    assert.equal((await estranho(m, c, m === 'GET' ? undefined : {})).status, 401, `${m} ${c}`);
  }
  assert.equal((await estranho('POST', '/painel/entrar', { senha: 'errada' })).status, 403);
});

test('cadastro, entrada em outro aparelho com confirmação e trava de tentativas', async () => {
  const r = await ana('POST', '/cliente/cadastrar', { telefone: '(88) 98888-1111', nome: 'Ana Lima', endereco });
  assert.equal(r.status, 201);
  assert.equal((await ana('GET', '/cliente')).corpo.nome, 'Ana Lima');

  const outro = aparelho();
  assert.deepEqual((await outro('POST', '/cliente/identificar', { telefone: '88988881111' })).corpo, { existe: true, desafio: 'numero' });
  assert.equal((await outro('POST', '/cliente/cadastrar', { telefone: '88988881111', nome: 'X' })).status, 409);
  assert.equal((await outro('POST', '/cliente/entrar', { telefone: '88988881111', resposta: '1' })).status, 403);
  assert.equal((await outro('GET', '/cliente')).corpo, null);
  assert.equal((await outro('POST', '/cliente/entrar', { telefone: '88988881111', resposta: '123' })).corpo.nome, 'Ana Lima');
  for (let i = 0; i < 5; i++) await outro('POST', '/cliente/entrar', { telefone: '88988881111', resposta: '9' });
  assert.equal((await outro('POST', '/cliente/entrar', { telefone: '88988881111', resposta: '123' })).status, 429);
});

test('pedido: servidor decide o valor, não duplica e segue até a entrega', async () => {
  assert.equal((await aparelho()('POST', '/pedidos', pedido())).status, 401);
  const barato = await ana('POST', '/pedidos', pedido({ totalVisto: 1 }));
  assert.equal(barato.status, 409);
  assert.equal(barato.corpo.mudou, true);

  const envio = pedido({ observacao: 'Tocar a campainha' });
  const [a, b] = await Promise.all([ana('POST', '/pedidos', envio), ana('POST', '/pedidos', envio)]);
  assert.equal(a.corpo.numero, b.corpo.numero);
  assert.equal(a.corpo.total, 1800 + 500 + 400);
  assert.equal((await ana('GET', '/pedidos')).corpo.length, 1);

  const { numero, token } = a.corpo;
  const visto = (await aparelho()('GET', `/pedidos/${token}`)).corpo;
  assert.equal(visto.status, 'recebido');
  for (const campo of ['nome', 'telefone', 'endereco']) assert.equal(visto[campo], null);
  assert.equal((await aparelho()('POST', `/pedidos/${token}/cancelar`)).status, 403);

  const mudar = (de, status) => dono('POST', `/painel/pedidos/${numero}/status`, { de, status });
  assert.equal((await mudar('recebido', 'pronto')).status, 409, 'entrega não passa por retirada');
  for (const [de, para] of [['recebido', 'aceito'], ['aceito', 'preparo'], ['preparo', 'saiu'], ['saiu', 'entregue']]) {
    assert.equal((await mudar(de, para)).status, 200);
    assert.equal((await ana('GET', `/pedidos/${token}`)).corpo.status, para);
    if (para === 'aceito') assert.equal((await ana('POST', `/pedidos/${token}/cancelar`)).status, 409);
  }
  assert.equal((await mudar('aceito', 'preparo')).status, 409, 'tela desatualizada não sobrescreve');
  assert.equal((await ana('GET', `/pedidos/${token}`)).corpo.historico.length, 5);
});

test('pedido: cliente cancela antes do aceite; troco e bairro são conferidos', async () => {
  const r = await ana('POST', '/pedidos', pedido());
  assert.equal((await ana('POST', `/pedidos/${r.corpo.token}/cancelar`)).status, 200);
  assert.equal((await ana('GET', `/pedidos/${r.corpo.token}`)).corpo.status, 'cancelado');
  assert.match((await ana('POST', '/pedidos', pedido({ pagamento: 'dinheiro', trocoPara: 1000 }))).corpo.erro, /troco/);
  assert.match((await ana('POST', '/pedidos', pedido({ itens: [] }))).corpo.erro, /vazia/);
});

test('painel: preço novo vale na hora, item em falta e pausa bloqueiam o pedido', async () => {
  const { corpo } = await dono('GET', '/painel/cardapio');
  const acai = corpo.produtos.find((p) => p.id === 'acai-no-copo');
  const com = (d) => dono('PUT', '/painel/produtos/acai-no-copo', { ...acai, ...d });
  await com({ tamanhos: acai.tamanhos.map((t) => ({ ...t, preco: t.preco + 100 })) });
  assert.equal((await ana('POST', '/pedidos', pedido())).status, 409);
  assert.equal((await ana('POST', '/pedidos/calcular', pedido())).corpo.total, 2800);
  await com({ ativo: false });
  assert.match((await ana('POST', '/pedidos', pedido())).corpo.erro, /disponível/);
  await com({});
  await dono('PUT', '/painel/pausa', { pausada: true });
  assert.match((await ana('POST', '/pedidos', pedido())).corpo.erro, /pausados/);
  await dono('PUT', '/painel/loja', { ...corpo.loja, pausada: false });
  assert.equal((await ana('GET', '/cardapio')).corpo.situacao.aberta, false, 'salvar a loja não tira a pausa');
  await dono('PUT', '/painel/pausa', { pausada: false });
});

test('painel: cria, ordena e exclui; valida entradas', async () => {
  const cat = (await dono('PUT', '/painel/categorias/novo', { nome: 'Doces' })).corpo.id;
  const novo = { categoriaId: cat, nome: 'Pudim', descricao: '', preco: 900, ativo: true, tamanhos: [], grupos: [] };
  const id = (await dono('PUT', '/painel/produtos/novo', novo)).corpo.id;
  assert.ok((await ana('GET', '/cardapio')).corpo.produtos.some((p) => p.nome === 'Pudim'));
  assert.equal((await dono('DELETE', `/painel/categorias/${cat}`)).status, 409);
  assert.equal((await dono('PUT', '/painel/produtos/novo', { ...novo, preco: -5 })).status, 400);
  assert.equal((await dono('PUT', '/painel/categorias/ordem', { ids: [cat, 'bebidas', 'acai'] })).status, 200);
  assert.equal((await ana('GET', '/cardapio')).corpo.categorias[0].id, cat);
  assert.equal((await dono('DELETE', `/painel/produtos/${id}`)).status, 200);
  assert.equal((await dono('DELETE', `/painel/categorias/${cat}`)).status, 200);
});

test('painel: foto é guardada e servida; arquivo que não é foto é recusado', async () => {
  const png = `data:image/png;base64,${Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(400_000)]).toString('base64')}`;
  const { status, corpo } = await dono('POST', '/painel/imagens', { dados: png });
  assert.equal(status, 201);
  const img = await ana('GET', `/imagens/${corpo.id}`);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal(img.corpo.byteLength, 400_004);
  const svg = Buffer.from('<svg onload="alert(1)"/>').toString('base64');
  assert.equal((await dono('POST', '/painel/imagens', { dados: svg })).status, 400);
});

test('cupom de primeira compra vale só para quem nunca pediu', async () => {
  const c = { codigo: 'bemvindo', tipo: 'percentual', valor: 10, minimo: 0, primeiraCompra: true, ativo: true };
  assert.equal((await dono('PUT', '/painel/cupons/novo', c)).status, 200);
  assert.equal((await dono('PUT', '/painel/cupons/novo', c)).status, 400, 'código repetido');
  assert.match((await ana('POST', '/pedidos/calcular', pedido({ cupom: 'BEMVINDO' }))).corpo.erro, /primeira/);
  const beto = aparelho();
  await beto('POST', '/cliente/cadastrar', { telefone: '88977772222', nome: 'Beto' });
  assert.equal((await beto('POST', '/pedidos/calcular', pedido({ cupom: 'bemvindo', tipo: 'retirada' }))).corpo.total, 2070);
});

test('excluir a conta apaga os dados pessoais dos pedidos', async () => {
  assert.equal((await ana('DELETE', '/cliente')).status, 200);
  assert.equal((await ana('GET', '/cliente')).corpo, null);
  const linhas = await banco.todos("SELECT nome, telefone, endereco FROM pedidos WHERE telefone = '88988881111' OR nome LIKE 'Ana%'");
  assert.equal(linhas.length, 0);
});

test('senha do painel: troca derruba as outras sessões e ADMIN_SENHA nova recupera o acesso', async () => {
  const outro = aparelho();
  await outro('POST', '/painel/entrar', { senha: 'senha-de-teste' });
  assert.equal((await dono('PUT', '/painel/senha', { atual: 'senha-de-teste', nova: 'outra-senha' })).status, 200);
  assert.equal((await outro('GET', '/painel/pedidos')).status, 401);
  assert.equal((await dono('GET', '/painel/pedidos')).status, 200);
  await prepararSenha(banco, 'senha-de-teste'); // reinício com a mesma variável não desfaz a troca
  assert.equal((await outro('POST', '/painel/entrar', { senha: 'outra-senha' })).status, 200);
  await prepararSenha(banco, 'senha-recuperada');
  assert.equal((await outro('POST', '/painel/entrar', { senha: 'senha-recuperada' })).status, 200);
});
