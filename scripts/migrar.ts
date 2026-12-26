import { existsSync } from "node:fs";
import { migrarPostgres } from "@/server/db/migrar";

// Variáveis já definidas no ambiente têm prioridade sobre os arquivos.
for (const arquivo of [".env.local", ".env"]) {
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
}

// A trava de migração precisa de conexão direta; o Neon oferece essa variável além da conexão em pool.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL para migrar o Postgres. Sem ela, o PGlite migra sozinho no desenvolvimento.");
  process.exit(1);
}

migrarPostgres(url).then(
  () => console.log("Banco migrado."),
  (erro: unknown) => {
    console.error("Falha na migração:", erro);
    process.exit(1);
  },
);
