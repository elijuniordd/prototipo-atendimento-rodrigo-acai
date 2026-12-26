import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  DIAS_SESSAO_CLIENTE,
  DIAS_SESSAO_PAINEL,
  exigirPainel,
  lerSessaoCliente,
  type SessaoCliente,
} from "./auth";
import { getDb, type Banco } from "./db";
import { emProducao } from "./env";
import { ErroNegocio, invalido, naoAutorizado, naoEncontrado } from "./erros";
import { limitar } from "./limite";

export const COOKIE_APARELHO = "ra_aparelho";
export const COOKIE_CLIENTE = "ra_cliente";
export const COOKIE_PAINEL = "ra_painel";
const LIMITE_CORPO = 200_000;

export interface Contexto<P> {
  req: NextRequest;
  db: Banco;
  params: P;
}

const erroJson = (status: number, codigo: string, mensagem: string, campos?: Record<string, string>) =>
  NextResponse.json({ erro: { codigo, mensagem, campos } }, { status });

function host(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

/** Gravações só são aceitas a partir das próprias páginas do site. */
export function origemConfere(req: NextRequest): boolean {
  const origem = host(req.headers.get("origin") ?? "");
  if (!origem) return false;
  return [
    req.headers.get("host"),
    req.headers.get("x-forwarded-host"),
    host(process.env.SITE_URL ?? ""),
  ].includes(origem);
}

export function enderecoDoSite(req: NextRequest): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const nomeHost = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const protocolo = req.headers.get("x-forwarded-proto")?.split(",")[0] ?? req.nextUrl.protocol.replace(":", "");
  return `${protocolo}://${nomeHost}`;
}

/** Envolve um handler: confere origem nas gravações, trata erros e desliga o cache. */
export function rota<P = object>(handler: (contexto: Contexto<P>) => Promise<Response>) {
  return async (req: NextRequest, segmento: { params: Promise<P> }): Promise<Response> => {
    let resposta: Response;
    try {
      if (req.method !== "GET" && req.method !== "HEAD" && !origemConfere(req)) {
        throw new ErroNegocio(403, "origem_invalida", "Requisição recusada. Atualize a página e tente de novo.");
      }
      resposta = await handler({ req, db: await getDb(), params: await segmento.params });
    } catch (erro) {
      if (erro instanceof ErroNegocio) {
        resposta = erroJson(erro.status, erro.codigo, erro.message, erro.campos);
      } else {
        console.error(`Erro em ${req.method} ${req.nextUrl.pathname}:`, erro);
        resposta = erroJson(500, "erro_interno", "Algo deu errado do nosso lado. Tente de novo.");
      }
    }
    if (!resposta.headers.has("Cache-Control")) resposta.headers.set("Cache-Control", "no-store");
    return resposta;
  };
}

export function validar<T>(esquema: z.ZodType<T>, valor: unknown): T {
  const resultado = esquema.safeParse(valor);
  if (resultado.success) return resultado.data;
  const campos: Record<string, string> = {};
  for (const problema of resultado.error.issues) campos[problema.path.join(".")] ??= problema.message;
  throw invalido("dados_invalidos", "Confira os dados preenchidos.", campos);
}

export async function corpo<T>(req: NextRequest, esquema: z.ZodType<T>): Promise<T> {
  const bruto = await req.text();
  if (bruto.length > LIMITE_CORPO) throw new ErroNegocio(413, "corpo_grande", "Dados grandes demais.");
  let valor: unknown;
  try {
    valor = JSON.parse(bruto);
  } catch {
    throw invalido("json_invalido", "Dados inválidos.");
  }
  return validar(esquema, valor);
}

export const consulta = <T>(req: NextRequest, esquema: z.ZodType<T>): T =>
  validar(esquema, Object.fromEntries(req.nextUrl.searchParams));

export function idDaRota(valor: string): number {
  const id = Number(valor);
  if (!/^\d{1,9}$/.test(valor) || id < 1) throw naoEncontrado();
  return id;
}

/** Limite de tentativas por endereço de rede. */
export async function limitarPorIp(
  { req, db }: { req: NextRequest; db: Banco },
  nome: string,
  maximo: number,
  janelaSegundos: number,
): Promise<void> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  await limitar(db, `${nome}:${ip.slice(0, 64)}`, maximo, janelaSegundos);
}

const opcoesCookie = (dias: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: emProducao(),
  path: "/",
  maxAge: dias * 86_400,
});

export function gravarCookiesCliente(resposta: NextResponse, aparelho: string, sessao: string): void {
  resposta.cookies.set(COOKIE_APARELHO, aparelho, opcoesCookie(730));
  resposta.cookies.set(COOKIE_CLIENTE, sessao, opcoesCookie(DIAS_SESSAO_CLIENTE));
}

export function gravarCookiePainel(resposta: NextResponse, sessao: string): void {
  resposta.cookies.set(COOKIE_PAINEL, sessao, opcoesCookie(DIAS_SESSAO_PAINEL));
}

export const sessaoCliente = ({ req, db }: { req: NextRequest; db: Banco }) =>
  lerSessaoCliente(db, req.cookies.get(COOKIE_CLIENTE)?.value, req.cookies.get(COOKIE_APARELHO)?.value);

export async function exigirCliente(contexto: { req: NextRequest; db: Banco }): Promise<SessaoCliente> {
  const sessao = await sessaoCliente(contexto);
  if (!sessao) throw naoAutorizado();
  return sessao;
}

export const exigirDono = ({ req, db }: { req: NextRequest; db: Banco }) =>
  exigirPainel(db, req.cookies.get(COOKIE_PAINEL)?.value);
