// Sobe o site em modo de produção sobre um banco criado só para os testes.
import { execSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { Client } from "pg";
import { SENHA_DO_PAINEL } from "./dados";

const BANCO = "rodrigo_acai_e2e";

async function principal() {
  for (const arquivo of [".env.local", ".env"]) {
    if (existsSync(arquivo)) process.loadEnvFile(arquivo);
  }
  const servidorDeBanco = process.env.E2E_DATABASE_URL;
  if (!servidorDeBanco) {
    throw new Error("Defina E2E_DATABASE_URL com um Postgres para os testes. Veja a seção Testes do README.");
  }

  // Apaga e recria apenas o banco dos testes; o banco apontado pela URL não é alterado.
  const admin = new Client({ connectionString: servidorDeBanco });
  await admin.connect();
  await admin.query(`drop database if exists ${BANCO} with (force)`);
  await admin.query(`create database ${BANCO}`);
  await admin.end();

  const url = new URL(servidorDeBanco);
  url.pathname = `/${BANCO}`;
  const porta = process.env.E2E_PORTA ?? "3100";
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    PORT: porta,
    DATABASE_URL: url.toString(),
    DATABASE_URL_UNPOOLED: url.toString(),
    AUTH_SECRET: "segredo-usado-somente-nos-testes-de-ponta-a-ponta",
    ADMIN_PASSWORD: SENHA_DO_PAINEL,
    SITE_URL: `http://localhost:${porta}`,
    STORE_WHATSAPP: "",
  };
  execSync("npm run build", { env, stdio: "inherit" });

  const site = spawn("npm", ["start"], { env, stdio: "inherit" });
  for (const sinal of ["SIGINT", "SIGTERM"] as const) process.on(sinal, () => site.kill(sinal));
  site.on("exit", (codigo) => process.exit(codigo ?? 0));
}

principal().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
