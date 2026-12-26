import { and, desc, eq } from "drizzle-orm";
import type { DadosEndereco, Endereco, EnderecoSalvo, Eu } from "@/lib/tipos";
import type { SessaoCliente } from "./auth";
import type { Banco } from "./db";
import * as t from "./db/esquema";
import { invalido, naoEncontrado } from "./erros";

const MAXIMO_ENDERECOS = 10;

/** Entra (ou cadastra) pelo telefone. Devolve o id do par cliente + aparelho. */
export async function entrar(
  db: Banco,
  dados: { telefone: string; nome: string; hash: string },
): Promise<number> {
  return db.transaction(async (tx) => {
    await tx.insert(t.clientes).values({ telefone: dados.telefone, nome: dados.nome }).onConflictDoNothing();
    const [cliente] = await tx.select().from(t.clientes).where(eq(t.clientes.telefone, dados.telefone));
    const [aparelho] = await tx
      .insert(t.aparelhos)
      .values({ clienteId: cliente.id, hash: dados.hash, nome: dados.nome })
      .onConflictDoUpdate({ target: [t.aparelhos.clienteId, t.aparelhos.hash], set: { nome: dados.nome } })
      .returning({ id: t.aparelhos.id });
    return aparelho.id;
  });
}

export async function listarEnderecos(db: Banco, aparelhoId: number): Promise<EnderecoSalvo[]> {
  const linhas = await db
    .select()
    .from(t.enderecos)
    .where(eq(t.enderecos.aparelhoId, aparelhoId))
    .orderBy(desc(t.enderecos.id));
  return linhas.map(({ aparelhoId: _a, ...endereco }) => endereco);
}

export async function lerEu(db: Banco, sessao: SessaoCliente | null): Promise<Eu> {
  if (!sessao) return { cliente: null, enderecos: [] };
  return {
    cliente: { nome: sessao.nome, telefone: sessao.telefone },
    enderecos: await listarEnderecos(db, sessao.aparelhoId),
  };
}

export async function renomear(db: Banco, sessao: SessaoCliente, nome: string): Promise<void> {
  await db.update(t.aparelhos).set({ nome }).where(eq(t.aparelhos.id, sessao.aparelhoId));
}

/** Com taxa por bairro, o nome do bairro vem da lista cadastrada, nunca do navegador. */
export async function resolverEndereco(db: Banco, dados: DadosEndereco, porBairro: boolean): Promise<Endereco> {
  const base = {
    rua: dados.rua,
    numero: dados.numero,
    complemento: dados.complemento ?? "",
    referencia: dados.referencia ?? "",
  };
  if (porBairro) {
    const [bairro] = dados.bairroId
      ? await db
          .select()
          .from(t.bairros)
          .where(and(eq(t.bairros.id, dados.bairroId), eq(t.bairros.ativo, true)))
      : [];
    if (!bairro) {
      throw invalido("bairro_invalido", "Escolha um bairro atendido.", { bairroId: "Escolha o bairro." });
    }
    return { ...base, bairro: bairro.nome, bairroId: bairro.id };
  }
  if (!dados.bairro) throw invalido("bairro_invalido", "Informe o bairro.", { bairro: "Informe o bairro." });
  return { ...base, bairro: dados.bairro, bairroId: null };
}

/** Reaproveita um endereço idêntico e guarda no máximo os dez mais recentes. */
export async function guardarEndereco(db: Banco, aparelhoId: number, endereco: Endereco): Promise<EnderecoSalvo> {
  const salvos = await listarEnderecos(db, aparelhoId);
  const igual = salvos.find((s) =>
    (["rua", "numero", "bairro", "bairroId", "complemento", "referencia"] as const).every((k) => s[k] === endereco[k]),
  );
  if (igual) return igual;
  for (const antigo of salvos.slice(MAXIMO_ENDERECOS - 1)) {
    await db.delete(t.enderecos).where(eq(t.enderecos.id, antigo.id));
  }
  const [linha] = await db
    .insert(t.enderecos)
    .values({ ...endereco, aparelhoId })
    .returning();
  const { aparelhoId: _a, ...salvo } = linha;
  return salvo;
}

export async function excluirEndereco(db: Banco, aparelhoId: number, id: number): Promise<void> {
  const [linha] = await db
    .delete(t.enderecos)
    .where(and(eq(t.enderecos.id, id), eq(t.enderecos.aparelhoId, aparelhoId)))
    .returning({ id: t.enderecos.id });
  if (!linha) throw naoEncontrado("Endereço não encontrado.");
}
