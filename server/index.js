import { fileURLToPath } from 'node:url';
import express from 'express';
import { criarApp } from './app.js';
import { abrirBanco } from './banco.js';
import { prepararSenha } from './seguranca.js';

const producao = process.env.NODE_ENV === 'production';
const porta = Number(process.env.PORT) || 3000;

if (producao && !process.env.DATABASE_URL) {
  console.warn('Aviso: DATABASE_URL não definida. Os dados ficam em dados/loja.db e somem se a hospedagem não tiver disco permanente.');
}
const banco = await abrirBanco();
await prepararSenha(banco);
const app = criarApp(banco);

if (producao) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  app.use('/assets', express.static(`${dist}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(dist, { index: false }));
  app.use((_req, res) => res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: dist }));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true } });
  app.use(vite.middlewares);
}

app.listen(porta, () => {
  console.log(`Loja:   http://localhost:${porta}`);
  console.log(`Painel: http://localhost:${porta}/painel`);
});
