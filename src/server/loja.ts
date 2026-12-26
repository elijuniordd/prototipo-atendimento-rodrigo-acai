import { asc, eq } from "drizzle-orm";
import { estaNoHorario, proximaAbertura } from "@/lib/horario";
import type { Configuracao, Loja, Pagamento } from "@/lib/tipos";
import { lerCardapio } from "./cardapio";
import type { Banco } from "./db";
import { bairros, configuracao } from "./db/esquema";

export async function lerConfiguracao(db: Banco): Promise<Configuracao> {
  const [linha] = await db.select().from(configuracao);
  if (!linha) throw new Error("Loja sem configuração: rode npm run db:migrate.");
  const { id: _id, senhaHash: _hash, versaoSessao: _versao, ...publica } = linha;
  return publica;
}

export async function salvarConfiguracao(db: Banco, dados: Configuracao): Promise<Configuracao> {
  await db.update(configuracao).set(dados).where(eq(configuracao.id, 1));
  return lerConfiguracao(db);
}

export function situacao(config: Configuracao, agora: Date) {
  const noHorario = estaNoHorario(config.horarios, config.fuso, agora);
  const motivoFechada = config.pausada ? ("pausada" as const) : noHorario ? null : ("horario" as const);
  const proxima = motivoFechada === "horario" ? proximaAbertura(config.horarios, config.fuso, agora) : null;
  return { aberta: motivoFechada === null, motivoFechada, proxima };
}

export const pagamentosAceitos = (config: Configuracao): Pagamento[] =>
  (["pix", "dinheiro", "debito", "credito"] as const).filter((p) => config.pagamentos[p]);

export async function lerLoja(db: Banco, agora = new Date()): Promise<Loja> {
  const config = await lerConfiguracao(db);
  const { aberta, motivoFechada, proxima } = situacao(config, agora);
  const listaBairros = await db
    .select({ id: bairros.id, nome: bairros.nome, taxa: bairros.taxa })
    .from(bairros)
    .where(eq(bairros.ativo, true))
    .orderBy(asc(bairros.nome));
  return {
    nome: config.nome,
    descricao: config.descricao,
    whatsapp: config.whatsapp,
    endereco: config.endereco,
    fuso: config.fuso,
    horarios: config.horarios,
    aberta,
    motivoFechada,
    mensagemPausa: config.mensagemPausa,
    proximaAbertura: proxima?.instante.toISOString() ?? null,
    proximaAberturaTexto: proxima?.texto ?? null,
    aceitaEntrega: config.aceitaEntrega,
    aceitaRetirada: config.aceitaRetirada,
    taxaModo: config.taxaModo,
    taxaFixa: config.taxaFixa,
    pedidoMinimo: config.pedidoMinimo,
    tempoEntrega: { min: config.tempoEntregaMin, max: config.tempoEntregaMax },
    tempoRetirada: { min: config.tempoRetiradaMin, max: config.tempoRetiradaMax },
    pagamentos: pagamentosAceitos(config),
    bairros: listaBairros,
    categorias: await lerCardapio(db),
  };
}
