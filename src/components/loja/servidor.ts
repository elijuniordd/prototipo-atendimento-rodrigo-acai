import { cache } from "react";
import { getDb } from "@/server/db";
import { lerConfiguracao, lerLoja } from "@/server/loja";

/** Loja lida direto do banco para renderizar no servidor. */
export const lerLojaNoServidor = cache(async () => lerLoja(await getDb()));

export const lerFusoNoServidor = async () => (await lerConfiguracao(await getDb())).fuso;
