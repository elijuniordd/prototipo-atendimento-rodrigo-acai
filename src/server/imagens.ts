import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Banco } from "./db";
import { imagens } from "./db/esquema";
import { invalido, naoEncontrado } from "./erros";

export const TAMANHO_MAXIMO_IMAGEM = 600 * 1024;

/** O tipo vem dos bytes iniciais, nunca do nome ou do cabeçalho enviados. */
export function tipoDaImagem(dados: Uint8Array): string | null {
  const comeca = (assinatura: number[], inicio = 0) => assinatura.every((b, i) => dados[inicio + i] === b);
  if (comeca([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (comeca([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (comeca([0x52, 0x49, 0x46, 0x46]) && comeca([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export async function salvarImagem(db: Banco, dados: Uint8Array): Promise<string> {
  if (dados.length > TAMANHO_MAXIMO_IMAGEM) throw invalido("imagem_grande", "A imagem passa de 600 KB.");
  const tipo = tipoDaImagem(dados);
  if (!tipo) throw invalido("imagem_invalida", "Envie uma imagem JPEG, PNG ou WebP.");
  const id = randomUUID();
  await db.insert(imagens).values({ id, tipo, dados });
  return id;
}

export async function lerImagem(db: Banco, id: string) {
  const [imagem] = await db.select().from(imagens).where(eq(imagens.id, id));
  if (!imagem) throw naoEncontrado("Imagem não encontrada.");
  return imagem;
}
