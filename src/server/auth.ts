import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { eq, sql } from "drizzle-orm";
import type { Banco } from "./db";
import { aparelhos, clientes, configuracao } from "./db/esquema";
import { emProducao, segredoAuth } from "./env";
import { ErroNegocio, invalido, naoAutorizado } from "./erros";

const derivar = promisify(scrypt) as (senha: string, sal: Buffer, tamanho: number) => Promise<Buffer>;

export const DIAS_SESSAO_CLIENTE = 180;
export const DIAS_SESSAO_PAINEL = 30;
const SENHA_DE_DESENVOLVIMENTO = "acai123";

export const novoToken = (bytes = 24) => randomBytes(bytes).toString("base64url");
export const hashAparelho = (cookie: string) => createHash("sha256").update(cookie).digest("hex");

function iguais(a: string, b: string): boolean {
  const [ha, hb] = [a, b].map((v) => createHash("sha256").update(v).digest());
  return timingSafeEqual(ha, hb);
}

type Proposito = "cliente" | "painel";

function assinatura(corpo: string): string {
  return createHmac("sha256", segredoAuth()).update(corpo).digest("base64url");
}

function assinar(proposito: Proposito, valor: number, dias: number, agora = new Date()): string {
  const exp = agora.getTime() + dias * 86_400_000;
  const corpo = Buffer.from(JSON.stringify({ p: proposito, v: valor, exp })).toString("base64url");
  return `${corpo}.${assinatura(corpo)}`;
}

function verificar(proposito: Proposito, token: string | undefined, agora = new Date()): number | null {
  const [corpo, mac] = token?.split(".") ?? [];
  if (!corpo || !mac || !iguais(mac, assinatura(corpo))) return null;
  const dados = JSON.parse(Buffer.from(corpo, "base64url").toString()) as { p: string; v: number; exp: number };
  return dados.p === proposito && dados.exp > agora.getTime() ? dados.v : null;
}

export interface SessaoCliente {
  aparelhoId: number;
  clienteId: number;
  nome: string;
  telefone: string;
}

export const assinarSessaoCliente = (aparelhoId: number) => assinar("cliente", aparelhoId, DIAS_SESSAO_CLIENTE);

/** A sessão só vale junto com o cookie do aparelho que a criou. */
export async function lerSessaoCliente(
  db: Banco,
  sessao: string | undefined,
  cookieAparelho: string | undefined,
): Promise<SessaoCliente | null> {
  const aparelhoId = verificar("cliente", sessao);
  if (aparelhoId === null || !cookieAparelho) return null;
  const [linha] = await db
    .select({
      aparelhoId: aparelhos.id,
      clienteId: clientes.id,
      nome: aparelhos.nome,
      telefone: clientes.telefone,
      hash: aparelhos.hash,
    })
    .from(aparelhos)
    .innerJoin(clientes, eq(clientes.id, aparelhos.clienteId))
    .where(eq(aparelhos.id, aparelhoId));
  if (!linha || linha.hash !== hashAparelho(cookieAparelho)) return null;
  return { aparelhoId: linha.aparelhoId, clienteId: linha.clienteId, nome: linha.nome, telefone: linha.telefone };
}

export async function gerarHashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal, 64);
  return `scrypt$${sal.toString("base64url")}$${chave.toString("base64url")}`;
}

async function conferirHash(senha: string, hash: string): Promise<boolean> {
  const [, sal, esperado] = hash.split("$");
  const referencia = Buffer.from(esperado, "base64url");
  const chave = await derivar(senha, Buffer.from(sal, "base64url"), referencia.length);
  return timingSafeEqual(chave, referencia);
}

let avisou = false;

function senhaInicial(): string {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (emProducao()) {
    throw new ErroNegocio(503, "painel_sem_senha", "O painel está sem senha. Defina ADMIN_PASSWORD no servidor.");
  }
  if (!avisou) {
    console.warn(`ADMIN_PASSWORD não definida: usando "${SENHA_DE_DESENVOLVIMENTO}" (só em desenvolvimento).`);
    avisou = true;
  }
  return SENHA_DE_DESENVOLVIMENTO;
}

async function dadosSenha(db: Banco) {
  const [linha] = await db
    .select({ hash: configuracao.senhaHash, versao: configuracao.versaoSessao })
    .from(configuracao);
  return linha;
}

async function senhaConfere(senha: string, hash: string | null): Promise<boolean> {
  return hash ? conferirHash(senha, hash) : iguais(senha, senhaInicial());
}

/** Devolve o cookie de sessão do painel. */
export async function entrarPainel(db: Banco, senha: string): Promise<string> {
  const { hash, versao } = await dadosSenha(db);
  if (!(await senhaConfere(senha, hash))) throw new ErroNegocio(401, "senha_incorreta", "Senha incorreta.");
  return assinar("painel", versao, DIAS_SESSAO_PAINEL);
}

export async function exigirPainel(db: Banco, sessao: string | undefined): Promise<void> {
  const versao = verificar("painel", sessao);
  if (versao === null || versao !== (await dadosSenha(db)).versao) {
    throw naoAutorizado("Sessão encerrada. Entre no painel novamente.");
  }
}

/** Troca a senha, derruba as outras sessões e devolve um cookie novo para a atual. */
export async function trocarSenha(db: Banco, atual: string, nova: string): Promise<string> {
  const { hash } = await dadosSenha(db);
  if (!(await senhaConfere(atual, hash))) {
    throw invalido("senha_incorreta", "A senha atual não confere.", { senhaAtual: "Senha incorreta." });
  }
  const [linha] = await db
    .update(configuracao)
    .set({ senhaHash: await gerarHashSenha(nova), versaoSessao: sql`${configuracao.versaoSessao} + 1` })
    .returning({ versao: configuracao.versaoSessao });
  return assinar("painel", linha.versao, DIAS_SESSAO_PAINEL);
}
