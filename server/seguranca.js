import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export class ErroHttp extends Error {
  constructor(status, mensagem, extra) { super(mensagem); this.status = status; this.extra = extra; }
}

export const novoToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
const hash = (texto) => createHash('sha256').update(texto).digest('hex');

export function hashSenha(senha) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${scryptSync(senha, sal, 32).toString('hex')}`;
}
export function conferirSenha(senha, guardada) {
  if (!guardada) return false;
  const [sal, esperado] = guardada.split(':').map((p) => Buffer.from(p, 'hex'));
  return timingSafeEqual(scryptSync(String(senha), sal, 32), esperado);
}

/**
 * Senha do painel: ADMIN_SENHA vale no primeiro início e sempre que o valor dela mudar.
 * Isso permite trocar a senha pelo painel e também recuperar o acesso pela hospedagem.
 */
export async function prepararSenha(banco, senhaEnv = process.env.ADMIN_SENHA) {
  const atual = (await banco.lerConfig('senha')) ?? {};
  if (senhaEnv) {
    if (senhaEnv.length < 8) throw new Error('ADMIN_SENHA precisa ter pelo menos 8 caracteres.');
    if (!conferirSenha(senhaEnv, atual.env)) {
      const h = hashSenha(senhaEnv);
      await banco.gravarConfig('senha', { env: h, painel: h });
      await banco.executar("DELETE FROM sessoes WHERE papel = 'dono'");
    }
    return;
  }
  if (atual.painel) return;
  if (process.env.NODE_ENV === 'production') throw new Error('Defina a variável ADMIN_SENHA para proteger o painel.');
  const senha = novoToken(6);
  await banco.gravarConfig('senha', { painel: hashSenha(senha) });
  console.log(`\n  Senha do painel criada para este computador: ${senha}\n  (para escolher outra, defina ADMIN_SENHA no arquivo .env)\n`);
}

const DURACAO = { cliente: 180, dono: 30 }; // dias
const nomeCookie = (papel) => `ra_${papel}`;

function lerCookie(req, nome) {
  for (const parte of (req.headers.cookie ?? '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
  }
  return null;
}
const opcoesCookie = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

export async function abrirSessao(banco, req, res, papel, clienteId = null) {
  const token = novoToken();
  const duracao = DURACAO[papel] * 86_400_000;
  await banco.lote([
    { sql: 'DELETE FROM sessoes WHERE expira_em < ?', args: [new Date().toISOString()] },
    {
      sql: 'INSERT INTO sessoes (hash, papel, cliente_id, expira_em) VALUES (?, ?, ?, ?)',
      args: [hash(token), papel, clienteId, new Date(Date.now() + duracao).toISOString()],
    },
  ]);
  res.cookie(nomeCookie(papel), token, { ...opcoesCookie(req), maxAge: duracao });
}

export async function lerSessao(banco, req, papel) {
  const token = lerCookie(req, nomeCookie(papel));
  if (!token) return null;
  return banco.um('SELECT * FROM sessoes WHERE hash = ? AND papel = ? AND expira_em > ?',
    [hash(token), papel, new Date().toISOString()]);
}

export async function fecharSessao(banco, req, res, papel) {
  const token = lerCookie(req, nomeCookie(papel));
  if (token) await banco.executar('DELETE FROM sessoes WHERE hash = ?', [hash(token)]);
  res.clearCookie(nomeCookie(papel), opcoesCookie(req));
}

/** Limite simples de tentativas, em memória. */
export function criarLimite({ maximo, janelaMin }) {
  const mapa = new Map();
  const vivo = (chave) => {
    const r = mapa.get(chave);
    if (r && r.ate > Date.now()) return r;
    mapa.delete(chave);
    return null;
  };
  return {
    /** Conta uma tentativa e lança 429 se passou do limite. */
    contar(chave) {
      if (mapa.size > 10_000) for (const k of mapa.keys()) vivo(k);
      const r = vivo(chave) ?? { n: 0, ate: Date.now() + janelaMin * 60_000 };
      if (r.n >= maximo) {
        throw new ErroHttp(429, `Muitas tentativas. Espere ${Math.ceil((r.ate - Date.now()) / 60_000)} min e tente de novo.`);
      }
      r.n++;
      mapa.set(chave, r);
    },
    zerar: (chave) => mapa.delete(chave),
  };
}
