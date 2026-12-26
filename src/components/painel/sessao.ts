import { cookies } from "next/headers";
import { exigirPainel } from "@/server/auth";
import { getDb } from "@/server/db";
import { ErroNegocio } from "@/server/erros";
import { COOKIE_PAINEL } from "@/server/http";

/** Verdadeiro quando o cookie do painel ainda vale. Só roda no servidor. */
export async function sessaoValida(): Promise<boolean> {
  const cookie = (await cookies()).get(COOKIE_PAINEL)?.value;
  try {
    await exigirPainel(await getDb(), cookie);
    return true;
  } catch (erro) {
    if (erro instanceof ErroNegocio) return false;
    throw erro;
  }
}
