import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { emProducao, urlDoBanco } from "@/server/env";
import * as esquema from "./esquema";

export type Banco = PgDatabase<PgQueryResultHKT, typeof esquema>;

async function criarPostgres(url: string): Promise<Banco> {
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  // Poucas conexões por instância: em ambiente serverless há muitas instâncias ao mesmo tempo.
  const pool = new Pool({
    connectionString: urlDoBanco(url),
    max: Number(process.env.PG_POOL_MAX) || 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  // Sem este ouvinte, uma conexão ociosa derrubada pelo servidor encerraria o processo.
  pool.on("error", (erro) => console.error("Conexão com o banco perdida:", erro.message));
  return drizzle(pool, { schema: esquema });
}

/** PGlite já migrado e semeado. Sem pasta, fica só na memória (testes). */
export async function criarPglite(pasta?: string): Promise<Banco> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const { semear } = await import("./semear");
  if (pasta) mkdirSync(path.dirname(pasta), { recursive: true });
  const db = drizzle(new PGlite(pasta), { schema: esquema });
  await migrate(db, { migrationsFolder: path.join(/*turbopackIgnore: true*/ process.cwd(), "drizzle") });
  await semear(db);
  return db;
}

async function conectar(): Promise<Banco> {
  const url = process.env.DATABASE_URL;
  if (url) return criarPostgres(url);
  if (emProducao()) throw new Error("Defina DATABASE_URL: o banco embutido não vale em produção.");
  return criarPglite(path.resolve(/*turbopackIgnore: true*/ process.env.PGLITE_DIR || ".data/pglite"));
}

const global_ = globalThis as typeof globalThis & { bancoDaLoja?: Promise<Banco> };

export function getDb(): Promise<Banco> {
  global_.bancoDaLoja ??= conectar().catch((erro: unknown) => {
    global_.bancoDaLoja = undefined;
    throw erro;
  });
  return global_.bancoDaLoja;
}
