import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { like, sql } from "drizzle-orm";
import { gerarHashSenha } from "@/server/auth";
import { getDb } from "@/server/db";
import { configuracao, tentativas } from "@/server/db/esquema";

// Variáveis já definidas no ambiente têm prioridade sobre os arquivos.
for (const arquivo of [".env.local", ".env"]) {
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
}

/** Lê uma linha da entrada padrão. No terminal, o que é digitado não aparece. */
function criarLeitor() {
  const terminal = Boolean(process.stdin.isTTY);
  const mudo = new Writable({ write: (_parte, _codificacao, pronto) => pronto() });
  const interfaceDeLinha = createInterface({ input: process.stdin, output: mudo, terminal });
  const linhas = interfaceDeLinha[Symbol.asyncIterator]();
  return {
    terminal,
    async perguntar(texto: string): Promise<string> {
      if (terminal) process.stdout.write(texto);
      const { value } = await linhas.next();
      if (terminal) process.stdout.write("\n");
      return value ?? "";
    },
    fechar: () => interfaceDeLinha.close(),
  };
}

async function principal() {
  const leitor = criarLeitor();
  const senha = await leitor.perguntar("Nova senha do painel: ");
  const repetida = leitor.terminal ? await leitor.perguntar("Repita a senha: ") : senha;
  leitor.fechar();
  if (senha.length < 8 || senha.length > 200) throw new Error("Use de 8 a 200 caracteres.");
  if (senha !== repetida) throw new Error("As senhas não são iguais.");

  console.log(process.env.DATABASE_URL ? "Gravando no Postgres de DATABASE_URL." : "Gravando no banco local em .data/.");
  const db = await getDb();
  const alteradas = await db
    .update(configuracao)
    .set({ senhaHash: await gerarHashSenha(senha), versaoSessao: sql`${configuracao.versaoSessao} + 1` })
    .returning({ id: configuracao.id });
  if (alteradas.length === 0) throw new Error("A loja ainda não foi criada. Rode npm run db:migrate antes.");
  await db.delete(tentativas).where(like(tentativas.chave, "painel%"));
  // O PGlite precisa ser fechado para gravar tudo em disco.
  const { $client } = db as unknown as { $client: { close?: () => Promise<void>; end?: () => Promise<void> } };
  await ($client.close?.() ?? $client.end?.());
  console.log("Senha redefinida. Quem estava no painel precisa entrar de novo.");
}

principal().then(
  () => process.exit(0),
  (erro: unknown) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  },
);
