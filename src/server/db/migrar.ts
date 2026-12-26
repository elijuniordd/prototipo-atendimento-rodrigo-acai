import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { urlDoBanco } from "@/server/env";
import * as esquema from "./esquema";
import { semear } from "./semear";

const TRAVA = 746_201_553;

/** Aplica as migrações no Postgres e semeia se a loja ainda não existir. Seguro com execuções simultâneas. */
export async function migrarPostgres(url: string): Promise<void> {
  const cliente = new Client({ connectionString: urlDoBanco(url) });
  await cliente.connect();
  try {
    await cliente.query("select pg_advisory_lock($1)", [TRAVA]);
    const db = drizzle(cliente, { schema: esquema });
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    await semear(db);
  } finally {
    // Encerrar a conexão também libera a trava.
    await cliente.end();
  }
}
