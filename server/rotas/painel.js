import { randomUUID } from 'node:crypto';
import { Router, json } from 'express';
import { agoraNaLoja, situacaoDaLoja } from '../../compartilhado/loja.js';
import { lerPedido, mudarStatus } from '../pedidos.js';
import { ErroHttp, abrirSessao, conferirSenha, criarLimite, fecharSessao, hashSenha, lerSessao } from '../seguranca.js';
import * as validar from '../validacao.js';

const TIPOS = { categorias: 'categoria', produtos: 'produto', grupos: 'grupo', cupons: 'cupom' };
const ASSINATURAS = [
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8],
  ['image/png', (b) => b.subarray(1, 4).toString() === 'PNG'],
  ['image/webp', (b) => b.subarray(8, 12).toString() === 'WEBP'],
];

export function rotasDoPainel(banco) {
  const r = Router();
  const limiteLogin = criarLimite({ maximo: 8, janelaMin: 15 });

  r.get('/sessao', async (req, res) => res.json({ dentro: !!(await lerSessao(banco, req, 'dono')) }));

  r.post('/entrar', async (req, res) => {
    limiteLogin.contar(req.ip);
    const { painel } = await banco.lerConfig('senha');
    if (!conferirSenha(req.body.senha ?? '', painel)) throw new ErroHttp(403, 'Senha incorreta.');
    limiteLogin.zerar(req.ip);
    await abrirSessao(banco, req, res, 'dono');
    res.json({ dentro: true });
  });

  r.use(async (req, _res, next) => {
    if (!(await lerSessao(banco, req, 'dono'))) throw new ErroHttp(401, 'Entre com a senha do painel.');
    next();
  });

  r.post('/sair', async (req, res) => {
    await fecharSessao(banco, req, res, 'dono');
    res.json({ ok: true });
  });

  r.put('/senha', async (req, res) => {
    limiteLogin.contar(req.ip);
    const senhas = await banco.lerConfig('senha');
    if (!conferirSenha(req.body.atual ?? '', senhas.painel)) throw new ErroHttp(403, 'A senha atual não confere.');
    limiteLogin.zerar(req.ip);
    const nova = String(req.body.nova ?? '');
    if (nova.length < 8 || nova.length > 200) throw new ErroHttp(400, 'A nova senha precisa ter pelo menos 8 caracteres.');
    await banco.gravarConfig('senha', { ...senhas, painel: hashSenha(nova) });
    await banco.executar("DELETE FROM sessoes WHERE papel = 'dono'");
    await abrirSessao(banco, req, res, 'dono');
    res.json({ ok: true });
  });

  // Pedidos

  r.get('/pedidos', async (req, res) => {
    const { loja } = await banco.cardapio();
    const hoje = agoraNaLoja(loja.fuso).dia;
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(req.query.dia) ? req.query.dia : null;
    const linhas = dia
      ? await banco.todos('SELECT * FROM pedidos WHERE dia = ? ORDER BY numero DESC', [dia])
      : await banco.todos("SELECT * FROM pedidos WHERE dia = ? OR status IN ('recebido', 'aceito', 'preparo', 'saiu', 'pronto') ORDER BY numero", [hoje]);
    res.json({ hoje, situacao: situacaoDaLoja(loja), pausada: loja.pausada, pedidos: linhas.map(lerPedido) });
  });

  r.post('/pedidos/:numero/status', async (req, res) => {
    const buscar = async () => lerPedido(await banco.um('SELECT * FROM pedidos WHERE numero = ?', [Number(req.params.numero) || 0]));
    const pedido = await buscar();
    if (!pedido) throw new ErroHttp(404, 'Pedido não encontrado.');
    const motivo = req.body.status === 'cancelado' ? validar.texto(req.body.motivo, 'o motivo', { max: 160 }) || null : null;
    const ok = pedido.status === req.body.de && await mudarStatus(banco, pedido, req.body.status, motivo);
    if (!ok) throw new ErroHttp(409, 'O pedido mudou em outra tela. A lista foi atualizada, confira e tente de novo.');
    res.json(await buscar());
  });

  // Loja, cardápio e cupons

  r.get('/cardapio', async (_req, res) => res.json(await banco.cardapio()));

  r.put('/loja', async (req, res) => {
    // O botão de pausa tem rota própria; salvar o formulário não pode desfazer uma pausa feita em outra tela.
    const { loja: atual } = await banco.cardapio();
    const loja = { ...validar.loja(req.body), pausada: atual.pausada };
    await banco.gravarConfig('loja', loja);
    res.json(loja);
  });

  r.put('/pausa', async (req, res) => {
    const { loja } = await banco.cardapio();
    await banco.gravarConfig('loja', { ...loja, pausada: !!req.body.pausada });
    res.json({ pausada: !!req.body.pausada });
  });

  r.put('/:lista/ordem', async (req, res) => {
    const tipo = Object.hasOwn(TIPOS, req.params.lista) && TIPOS[req.params.lista];
    if (!tipo || !Array.isArray(req.body.ids)) throw new ErroHttp(400, 'Lista inválida.');
    if (req.body.ids.length) {
      await banco.lote(req.body.ids.slice(0, 500).map((id, i) => ({
        sql: 'UPDATE catalogo SET ordem = ? WHERE id = ? AND tipo = ?', args: [i + 1, String(id), tipo],
      })));
    }
    banco.esquecerCardapio();
    res.json({ ok: true });
  });

  r.put('/:lista/:id', async (req, res, next) => {
    const tipo = Object.hasOwn(TIPOS, req.params.lista) && TIPOS[req.params.lista];
    if (!tipo) return next();
    const novo = req.params.id === 'novo';
    const id = novo ? randomUUID() : req.params.id;
    const cardapio = await banco.cardapio();
    const lista = cardapio[req.params.lista];
    if (!novo && !lista.some((x) => x.id === id)) throw new ErroHttp(404, 'Esse item foi excluído.');
    const dados = JSON.stringify(validar.catalogo[tipo](req.body, cardapio, id));
    if (novo) {
      const ordem = Math.max(0, ...lista.map((x) => x.ordem)) + 1;
      await banco.executar('INSERT INTO catalogo (id, tipo, ordem, dados) VALUES (?, ?, ?, ?)', [id, tipo, ordem, dados]);
    } else await banco.executar('UPDATE catalogo SET dados = ? WHERE id = ?', [dados, id]);
    banco.esquecerCardapio();
    if (tipo === 'produto') await limparImagens();
    res.json({ id });
  });

  r.delete('/:lista/:id', async (req, res, next) => {
    const tipo = Object.hasOwn(TIPOS, req.params.lista) && TIPOS[req.params.lista];
    if (!tipo) return next();
    if (tipo === 'categoria') {
      const { produtos } = await banco.cardapio();
      if (produtos.some((p) => p.categoriaId === req.params.id)) {
        throw new ErroHttp(409, 'Mova ou exclua os produtos dessa categoria antes de excluir ela.');
      }
    }
    await banco.executar('DELETE FROM catalogo WHERE id = ? AND tipo = ?', [req.params.id, tipo]);
    banco.esquecerCardapio();
    if (tipo === 'produto') await limparImagens();
    res.json({ ok: true });
  });

  /** Apaga fotos que nenhum produto usa. As mais novas ficam, porque o produto delas pode ainda não ter sido salvo. */
  async function limparImagens() {
    const usadas = new Set((await banco.cardapio()).produtos.map((p) => p.imagem));
    const linhas = await banco.todos('SELECT id FROM imagens');
    const limite = Date.now() - 86_400_000;
    const sobras = linhas.filter((l) => !usadas.has(l.id) && Number(l.id.split('-')[0]) < limite);
    if (sobras.length) await banco.lote(sobras.map((l) => ({ sql: 'DELETE FROM imagens WHERE id = ?', args: [l.id] })));
  }

  r.post('/imagens', json({ limit: '3mb' }), async (req, res) => {
    const dados = Buffer.from(String(req.body.dados ?? '').split(',').pop(), 'base64');
    const mime = ASSINATURAS.find(([, confere]) => confere(dados))?.[0];
    if (!mime) throw new ErroHttp(400, 'Use uma foto JPG, PNG ou WebP.');
    const id = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    await banco.executar('INSERT INTO imagens (id, mime, dados) VALUES (?, ?, ?)', [id, mime, dados]);
    res.status(201).json({ id });
  });

  // Clientes

  r.get('/clientes', async (req, res) => {
    const busca = `%${String(req.query.busca ?? '').replace(/[%_]/g, '')}%`;
    const digitos = String(req.query.busca ?? '').replace(/\D/g, '');
    const linhas = await banco.todos(
      `SELECT c.id, c.nome, c.telefone, c.enderecos, COUNT(p.numero) AS pedidos, COALESCE(SUM(p.total), 0) AS gasto, MAX(p.criado_em) AS ultimo
       FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id AND p.status <> 'cancelado'
       WHERE c.nome LIKE ? OR (? <> '' AND c.telefone LIKE ?)
       GROUP BY c.id ORDER BY ultimo DESC LIMIT 100`,
      [busca, digitos, `%${digitos}%`],
    );
    res.json(linhas.map((l) => ({ ...l, enderecos: JSON.parse(l.enderecos) })));
  });

  /** Para quem não consegue mais entrar: apaga os endereços e a confirmação passa a ser pelo primeiro nome. */
  r.post('/clientes/:id/liberar', async (req, res) => {
    const id = Number(req.params.id);
    await banco.lote([
      { sql: "UPDATE clientes SET enderecos = '[]' WHERE id = ?", args: [id] },
      { sql: 'DELETE FROM sessoes WHERE cliente_id = ?', args: [id] },
    ]);
    res.json({ ok: true });
  });

  return r;
}
