import express from 'express';
import { ErroPedido } from '../compartilhado/pedido.js';
import { rotasDaLoja } from './rotas/loja.js';
import { rotasDoPainel } from './rotas/painel.js';
import { ErroHttp, criarLimite } from './seguranca.js';

export function criarApp(banco) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', Number(process.env.PROXIES ?? 1));

  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    if (process.env.NODE_ENV === 'production') {
      res.set('Content-Security-Policy',
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    }
    next();
  });

  const limiteGeral = criarLimite({ maximo: 3000, janelaMin: 5 });
  const corpo = express.json({ limit: '200kb' });
  const api = express.Router();
  api.use((req, res, next) => {
    if (!req.path.startsWith('/imagens/')) limiteGeral.contar(req.ip);
    res.set('Cache-Control', 'no-store');
    // As fotos têm limite próprio, maior, dentro da rota do painel.
    return req.path === '/painel/imagens' ? next() : corpo(req, res, next);
  });
  api.use((req, _res, next) => { req.body ??= {}; next(); });
  api.get('/saude', (_req, res) => res.json({ ok: true }));
  api.use('/painel', rotasDoPainel(banco));
  api.use(rotasDaLoja(banco));
  api.use((_req, _res) => { throw new ErroHttp(404, 'Endereço não encontrado.'); });
  api.use((erro, _req, res, _next) => {
    if (erro instanceof ErroHttp) return res.status(erro.status).json({ erro: erro.message, ...erro.extra });
    if (erro instanceof ErroPedido) return res.status(400).json({ erro: erro.message });
    if (erro.type === 'entity.too.large') return res.status(413).json({ erro: 'Arquivo grande demais.' });
    if (erro.status >= 400 && erro.status < 500) return res.status(erro.status).json({ erro: 'Pedido inválido.' });
    console.error(erro);
    res.status(500).json({ erro: 'Algo deu errado aqui. Tente de novo em instantes.' });
  });
  app.use('/api', api);
  return app;
}
