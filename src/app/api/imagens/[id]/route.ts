import { rota } from "@/server/http";
import { lerImagem } from "@/server/imagens";

export const dynamic = "force-dynamic";

export const GET = rota<{ id: string }>(async ({ db, params }) => {
  const imagem = await lerImagem(db, params.id);
  return new Response(new Uint8Array(imagem.dados), {
    headers: {
      "Content-Type": imagem.tipo,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
