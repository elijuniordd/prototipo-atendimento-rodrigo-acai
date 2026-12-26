import { Router } from 'express';
import { normalizar } from '../../compartilhado/formato.js';
import { agoraNaLoja, situacaoDaLoja, taxaDoBairro } from '../../compartilhado/loja.js';
import { ErroPedido, descontoDoCupom, montarItem } from '../../compartilhado/pedido.js';
import { lerPedido, mudarStatus } from '../pedidos.js';
import { ErroHttp, abrirSessao, criarLimite, fecharSessao, lerSessao, novoToken } from '../seguranca.js';
import * as validar from '../validacao.js';

const publico = (c) => c && ({ nome: c.nome, telefone: c.telefone, enderecos: JSON.parse(c.enderecos) });

/** Pergunta de confirmação para quem entra em um aparelho novo, para o telefone sozinho não expor o endereço de ninguém. */
function desafioDe(cliente) {
  const [e] = JSON.parse(cliente.enderecos);
  if (!e) return { tipo: 'nome', resposta: normalizar(cliente.nome).split(' ')[0] };
  if (/\d/.test(e.numero)) return { tipo: 'numero', resposta: e.numero.replace(/\D/g, '') };
  return { tipo: 'rua', resposta: normalizar(e.rua) };
}

export function rotasDaLoja(banco) {
  const r = Router();
  const limiteIp = criarLimite({ maximo: 40, janelaMin: 15 });
  const limiteDesafio = criarLimite({ maximo: 5, janelaMin: 60 });
  const limitePedidos = criarLimite({ maximo: 10, janelaMin: 30 });

  const clienteDaSessao = async (req) => {
    const s = await lerSessao(banco, req, 'cliente');
    return s && banco.um('SELECT * FROM clientes WHERE id = ?', [s.cliente_id]);
  };
  const exigirCliente = async (req, _res, next) => {
    req.cliente = await clienteDaSessao(req);
    if (!req.cliente) throw new ErroHttp(401, 'Entre com seu telefone para continuar.');
    next();
  };
  const primeiraCompra = async (clienteId) =>
    !(await banco.um("SELECT 1 FROM pedidos WHERE cliente_id = ? AND status <> 'cancelado' LIMIT 1", [clienteId]));

  r.get('/cardapio', async (_req, res) => {
    const { loja, categorias, produtos, grupos } = await banco.cardapio();
    res.json({
      loja, situacao: situacaoDaLoja(loja), categorias, grupos,
      produtos: produtos.filter((p) => p.ativo),
    });
  });

  r.get('/imagens/:id', async (req, res) => {
    const img = await banco.um('SELECT mime, dados FROM imagens WHERE id = ?', [req.params.id]);
    if (!img) throw new ErroHttp(404, 'Imagem não encontrada.');
    res.set('Cache-Control', 'public, max-age=31536000, immutable').type(img.mime).send(Buffer.from(img.dados));
  });

  // Cliente

  r.get('/cliente', async (req, res) => res.json(publico(await clienteDaSessao(req))));

  r.post('/cliente/identificar', async (req, res) => {
    limiteIp.contar(req.ip);
    const tel = validar.telefone(req.body.telefone);
    const c = await banco.um('SELECT * FROM clientes WHERE telefone = ?', [tel]);
    res.json({ existe: !!c, desafio: c ? desafioDe(c).tipo : null });
  });

  r.post('/cliente/cadastrar', async (req, res) => {
    limiteIp.contar(req.ip);
    const tel = validar.telefone(req.body.telefone);
    const nome = validar.texto(req.body.nome, 'o seu nome', { max: 80, obrigatorio: true });
    const enderecos = req.body.endereco ? [validar.endereco(req.body.endereco)] : [];
    const { rows } = await banco.executar(
      'INSERT INTO clientes (telefone, nome, enderecos, criado_em) VALUES (?, ?, ?, ?) ON CONFLICT (telefone) DO NOTHING RETURNING *',
      [tel, nome, JSON.stringify(enderecos), new Date().toISOString()],
    );
    if (!rows[0]) throw new ErroHttp(409, 'Esse telefone já tem cadastro. Volte e entre com ele.');
    await abrirSessao(banco, req, res, 'cliente', rows[0].id);
    res.status(201).json(publico(rows[0]));
  });

  r.post('/cliente/entrar', async (req, res) => {
    limiteIp.contar(req.ip);
    const tel = validar.telefone(req.body.telefone);
    limiteDesafio.contar(tel);
    const c = await banco.um('SELECT * FROM clientes WHERE telefone = ?', [tel]);
    if (!c) throw new ErroHttp(404, 'Telefone sem cadastro.');
    const { tipo, resposta } = desafioDe(c);
    const dada = normalizar(req.body.resposta);
    const certa = tipo === 'numero' ? dada.replace(/\D/g, '') === resposta
      : tipo === 'nome' ? dada.split(' ')[0] === resposta : dada === resposta;
    if (!certa) throw new ErroHttp(403, 'Não confere com o cadastro. Tente de novo ou fale com a loja.');
    limiteDesafio.zerar(tel);
    await abrirSessao(banco, req, res, 'cliente', c.id);
    res.json(publico(c));
  });

  r.post('/cliente/sair', async (req, res) => {
    await fecharSessao(banco, req, res, 'cliente');
    res.json({ ok: true });
  });

  r.put('/cliente', exigirCliente, async (req, res) => {
    const nome = validar.texto(req.body.nome, 'o seu nome', { max: 80, obrigatorio: true });
    const enderecos = (Array.isArray(req.body.enderecos) ? req.body.enderecos : []).slice(0, 5).map(validar.endereco);
    const { rows } = await banco.executar('UPDATE clientes SET nome = ?, enderecos = ? WHERE id = ? RETURNING *',
      [nome, JSON.stringify(enderecos), req.cliente.id]);
    res.json(publico(rows[0]));
  });

  r.delete('/cliente', exigirCliente, async (req, res) => {
    const id = req.cliente.id;
    const aberto = await banco.um("SELECT 1 FROM pedidos WHERE cliente_id = ? AND status NOT IN ('entregue', 'cancelado') LIMIT 1", [id]);
    if (aberto) throw new ErroHttp(409, 'Você tem um pedido em andamento. Espere ele terminar para excluir a conta.');
    await banco.lote([
      { sql: "UPDATE pedidos SET cliente_id = NULL, nome = 'Cliente removido', telefone = '', endereco = NULL, observacao = '' WHERE cliente_id = ?", args: [id] },
      { sql: 'DELETE FROM sessoes WHERE cliente_id = ?', args: [id] },
      { sql: 'DELETE FROM clientes WHERE id = ?', args: [id] },
    ]);
    await fecharSessao(banco, req, res, 'cliente');
    res.json({ ok: true });
  });

  // Pedidos

  /** Calcula tudo de novo a partir do cardápio salvo: o valor enviado pela tela nunca é usado na cobrança. */
  async function calcular(corpo, cliente) {
    const cardapio = await banco.cardapio();
    const { loja } = cardapio;
    const itensPedidos = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (!itensPedidos.length) throw new ErroPedido('Sua sacola está vazia.');
    if (itensPedidos.length > 50) throw new ErroPedido('São itens demais para um pedido só.');
    const itens = itensPedidos.map((i) => montarItem(cardapio, i));
    const subtotal = itens.reduce((s, i) => s + i.total, 0);

    const tipo = corpo.tipo;
    if (!['entrega', 'retirada'].includes(tipo) || !loja[tipo]) throw new ErroPedido('Escolha entrega ou retirada.');
    let endereco = null;
    let taxa = 0;
    if (tipo === 'entrega') {
      endereco = validar.endereco(corpo.endereco);
      taxa = taxaDoBairro(loja, endereco.bairro);
      if (taxa === null) throw new ErroPedido(`Ainda não entregamos no bairro ${endereco.bairro}.`);
      if (loja.freteGratisAcima && subtotal >= loja.freteGratisAcima) taxa = 0;
    }

    let cupom = null;
    let desconto = 0;
    if (corpo.cupom) {
      const codigo = String(corpo.cupom).trim().toUpperCase();
      cupom = cardapio.cupons.find((c) => c.codigo === codigo);
      desconto = descontoDoCupom(cupom, {
        subtotal, taxa, hoje: agoraNaLoja(loja.fuso).dia, primeiraCompra: await primeiraCompra(cliente.id),
      });
    }
    return { loja, itens, subtotal, tipo, endereco, taxa, cupom: cupom?.codigo ?? null, desconto, total: subtotal + taxa - desconto };
  }

  r.post('/pedidos/calcular', exigirCliente, async (req, res) => {
    const { loja: _loja, itens: _itens, ...valores } = await calcular(req.body, req.cliente);
    res.json(valores);
  });

  r.post('/pedidos', exigirCliente, async (req, res) => {
    const chave = `${req.cliente.id}:${validar.texto(req.body.chave, 'a chave do pedido', { max: 60, obrigatorio: true })}`;
    const repetido = () => banco.um('SELECT * FROM pedidos WHERE chave = ?', [chave]);
    const anterior = await repetido();
    if (anterior) return res.json(lerPedido(anterior));

    const p = await calcular(req.body, req.cliente);
    const situacao = situacaoDaLoja(p.loja);
    if (!situacao.aberta) throw new ErroPedido(`${situacao.texto}.`);
    if (p.tipo === 'entrega' && p.subtotal < p.loja.pedidoMinimo) throw new ErroPedido('O pedido não chegou ao valor mínimo para entrega.');
    if (!p.loja.pagamentos.includes(req.body.pagamento)) throw new ErroPedido('Escolha a forma de pagamento.');
    if (req.body.totalVisto !== p.total) {
      throw new ErroHttp(409, 'Os valores mudaram enquanto você montava o pedido. Confira o novo total e envie de novo.', { mudou: true });
    }
    const troco = req.body.pagamento === 'dinheiro' && req.body.trocoPara ? validar.inteiro(req.body.trocoPara, 'troco') : null;
    if (troco && troco < p.total) throw new ErroPedido('O valor para troco é menor que o total do pedido.');

    limitePedidos.contar(req.cliente.id);
    const agora = new Date();
    const { rows } = await banco.executar(
      `INSERT INTO pedidos (token, chave, cliente_id, nome, telefone, tipo, endereco, itens, subtotal, taxa, desconto,
        cupom, total, pagamento, troco_para, observacao, status, historico, dia, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'recebido', ?, ?, ?) ON CONFLICT (chave) DO NOTHING RETURNING *`,
      [novoToken(12), chave, req.cliente.id, req.cliente.nome, req.cliente.telefone, p.tipo,
        p.endereco && JSON.stringify(p.endereco), JSON.stringify(p.itens), p.subtotal, p.taxa, p.desconto,
        p.cupom, p.total, req.body.pagamento, troco, validar.texto(req.body.observacao, 'a observação', { max: 300 }),
        JSON.stringify([{ status: 'recebido', em: agora.toISOString() }]), agoraNaLoja(p.loja.fuso, agora).dia, agora.toISOString()],
    );
    res.status(201).json(lerPedido(rows[0] ?? (await repetido())));
  });

  r.get('/pedidos', exigirCliente, async (req, res) => {
    const linhas = await banco.todos('SELECT * FROM pedidos WHERE cliente_id = ? ORDER BY numero DESC LIMIT 30', [req.cliente.id]);
    res.json(linhas.map(lerPedido));
  });

  /** Quem tem o link vê o andamento. Nome, telefone e endereço só aparecem para quem fez o pedido. */
  async function verPedido(req) {
    const pedido = lerPedido(await banco.um('SELECT * FROM pedidos WHERE token = ?', [req.params.token]));
    if (!pedido) throw new ErroHttp(404, 'Pedido não encontrado.');
    const s = await lerSessao(banco, req, 'cliente');
    return { ...pedido, meu: s !== null && s.cliente_id === pedido.clienteId };
  }

  r.get('/pedidos/:token', async (req, res) => {
    const { clienteId: _id, ...pedido } = await verPedido(req);
    if (!pedido.meu) Object.assign(pedido, { nome: null, telefone: null, endereco: null, observacao: '', trocoPara: null });
    res.json(pedido);
  });

  r.post('/pedidos/:token/cancelar', async (req, res) => {
    const pedido = await verPedido(req);
    if (!pedido.meu) throw new ErroHttp(403, 'Só quem fez o pedido pode cancelar.');
    const ok = pedido.status === 'recebido' && await mudarStatus(banco, pedido, 'cancelado', 'Cancelado pelo cliente');
    if (!ok) throw new ErroHttp(409, 'A loja já aceitou o pedido. Fale com ela pelo WhatsApp para cancelar.');
    res.json({ ok: true });
  });

  return r;
}
