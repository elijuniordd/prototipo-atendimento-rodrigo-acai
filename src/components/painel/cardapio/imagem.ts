const LADO_MAXIMO = 1000;
const PESO_MAXIMO = 600 * 1024;

const exportar = (tela: HTMLCanvasElement, tipo: string, qualidade: number) =>
  new Promise<Blob | null>((ok) => tela.toBlob(ok, tipo, qualidade));

/** Reduz a foto no próprio aparelho: no máximo 1000 px e 600 KB, em WebP ou JPEG. */
export async function reduzirImagem(arquivo: File): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  let escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  for (let tentativa = 0; tentativa < 4; tentativa++, escala *= 0.75) {
    tela.width = Math.max(1, Math.round(imagem.width * escala));
    tela.height = Math.max(1, Math.round(imagem.height * escala));
    const pincel = tela.getContext("2d")!;
    pincel.fillStyle = "#ffffff";
    pincel.fillRect(0, 0, tela.width, tela.height);
    pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
    for (const qualidade of [0.85, 0.72, 0.6]) {
      let blob = await exportar(tela, "image/webp", qualidade);
      // Navegadores sem WebP devolvem PNG; nesse caso vai JPEG.
      if (blob?.type !== "image/webp") blob = await exportar(tela, "image/jpeg", qualidade);
      if (blob && blob.size <= PESO_MAXIMO) return blob;
    }
  }
  throw new Error("Não foi possível reduzir a foto.");
}
