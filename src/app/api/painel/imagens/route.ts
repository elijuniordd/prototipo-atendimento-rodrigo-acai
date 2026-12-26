import { NextResponse } from "next/server";
import { urlImagem } from "@/server/cardapio";
import { ErroNegocio, invalido } from "@/server/erros";
import { exigirDono, rota } from "@/server/http";
import { salvarImagem, TAMANHO_MAXIMO_IMAGEM } from "@/server/imagens";

export const dynamic = "force-dynamic";

export const POST = rota(async (contexto) => {
  await exigirDono(contexto);
  const declarado = Number(contexto.req.headers.get("content-length"));
  if (declarado > TAMANHO_MAXIMO_IMAGEM + 10_000) {
    throw new ErroNegocio(413, "imagem_grande", "A imagem passa de 600 KB.");
  }
  const formulario = await contexto.req.formData().catch(() => null);
  const arquivo = formulario?.get("arquivo");
  if (!(arquivo instanceof File)) throw invalido("imagem_invalida", "Escolha uma imagem.");
  const id = await salvarImagem(contexto.db, new Uint8Array(await arquivo.arrayBuffer()));
  return NextResponse.json({ id, url: urlImagem(id) }, { status: 201 });
});
