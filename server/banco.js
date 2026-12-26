import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createClient } from '@libsql/client';
import { catalogoInicial, lojaInicial } from './dados-iniciais.js';

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS catalogo (
    id TEXT PRIMARY KEY, tipo TEXT NOT NULL, ordem INTEGER NOT NULL DEFAULT 0, dados TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS imagens (id TEXT PRIMARY KEY, mime TEXT NOT NULL, dados BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, telefone TEXT NOT NULL UNIQUE, nome TEXT NOT NULL,
    enderecos TEXT NOT NULL DEFAULT '[]', criado_em TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessoes (
    hash TEXT PRIMARY KEY, papel TEXT NOT NULL, cliente_id INTEGER, expira_em TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS pedidos (
    numero INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE, chave TEXT NOT NULL UNIQUE,
    cliente_id INTEGER, nome TEXT NOT NULL, telefone TEXT NOT NULL, tipo TEXT NOT NULL,
    endereco TEXT, itens TEXT NOT NULL, subtotal INTEGER NOT NULL, taxa INTEGER NOT NULL,
    desconto INTEGER NOT NULL, cupom TEXT, total INTEGER NOT NULL, pagamento TEXT NOT NULL,
    troco_para INTEGER, observacao TEXT NOT NULL, status TEXT NOT NULL, historico TEXT NOT NULL,
    motivo TEXT, dia TEXT NOT NULL, criado_em TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS pedidos_dia ON pedidos (dia)`,
  `CREATE INDEX IF NOT EXISTS pedidos_status ON pedidos (status)`,
  `CREATE INDEX IF NOT EXISTS pedidos_cliente ON pedidos (cliente_id)`,
];

export async function abrirBanco({
  url = process.env.DATABASE_URL || 'file:dados/loja.db',
  authToken = process.env.DATABASE_TOKEN || undefined,
  whatsapp = process.env.WHATSAPP_LOJA,
} = {}) {
  if (url.startsWith('file:')) mkdirSync(dirname(url.slice(5)) || '.', { recursive: true });
  const cliente = createClient({ url, authToken });
  await cliente.batch(ESQUEMA, 'write');

  const banco = {
    async todos(sql, args = []) { return (await cliente.execute({ sql, args })).rows; },
    async um(sql, args = []) { return (await cliente.execute({ sql, args })).rows[0] ?? null; },
    async executar(sql, args = []) { return cliente.execute({ sql, args }); },
    async lote(comandos) { return cliente.batch(comandos, 'write'); },
    fechar: () => cliente.close(),

    async lerConfig(chave) {
      const linha = await banco.um('SELECT valor FROM config WHERE chave = ?', [chave]);
      return linha ? JSON.parse(linha.valor) : null;
    },
    async gravarConfig(chave, valor) {
      await banco.executar(
        'INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor',
        [chave, JSON.stringify(valor)],
      );
      if (chave === 'loja') cardapio = null;
    },

    /** Cardápio completo em memória. Qualquer edição no painel chama esquecerCardapio(). */
    async cardapio() {
      cardapio ??= (async () => {
        const [loja, linhas] = await Promise.all([
          banco.lerConfig('loja'),
          banco.todos('SELECT id, tipo, ordem, dados FROM catalogo ORDER BY ordem, id'),
        ]);
        const doTipo = (tipo) => linhas.filter((l) => l.tipo === tipo)
          .map((l) => ({ ...JSON.parse(l.dados), id: l.id, ordem: l.ordem }));
        return {
          loja,
          categorias: doTipo('categoria'), produtos: doTipo('produto'),
          grupos: doTipo('grupo'), cupons: doTipo('cupom'),
        };
      })().catch((erro) => { cardapio = null; throw erro; });
      return cardapio;
    },
    esquecerCardapio() { cardapio = null; },
  };
  let cardapio = null;

  if (!(await banco.lerConfig('loja'))) {
    await banco.lote([
      { sql: 'INSERT INTO config (chave, valor) VALUES (?, ?)', args: ['loja', JSON.stringify(lojaInicial(whatsapp))] },
      ...catalogoInicial().map(({ id, tipo, ordem, ...dados }) => ({
        sql: 'INSERT INTO catalogo (id, tipo, ordem, dados) VALUES (?, ?, ?, ?)',
        args: [id, tipo, ordem, JSON.stringify(dados)],
      })),
    ]);
  }
  return banco;
}
