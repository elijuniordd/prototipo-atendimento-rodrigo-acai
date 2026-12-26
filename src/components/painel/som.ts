/** Aviso sonoro gerado por WebAudio, sem arquivo. O navegador só libera depois de um toque. */
let contexto: AudioContext | null = null;

export async function destravarSom(): Promise<boolean> {
  try {
    contexto ??= new AudioContext();
    if (contexto.state !== "running") {
      await Promise.race([contexto.resume(), new Promise((r) => setTimeout(r, 300))]);
    }
    return contexto.state === "running";
  } catch {
    return false;
  }
}

export const somLiberado = () => contexto?.state === "running";

/** Três notas curtas, repetidas duas vezes, para se ouvir com a loja cheia. */
export function tocarAviso(): void {
  if (!contexto || contexto.state !== "running") return;
  const inicio = contexto.currentTime + 0.02;
  const notas = [880, 1175, 1568, 880, 1175, 1568];
  notas.forEach((frequencia, i) => {
    const comeco = inicio + i * 0.17 + (i >= 3 ? 0.2 : 0);
    const oscilador = contexto!.createOscillator();
    const volume = contexto!.createGain();
    oscilador.type = "triangle";
    oscilador.frequency.value = frequencia;
    volume.gain.setValueAtTime(0.0001, comeco);
    volume.gain.exponentialRampToValueAtTime(0.5, comeco + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, comeco + 0.16);
    oscilador.connect(volume).connect(contexto!.destination);
    oscilador.start(comeco);
    oscilador.stop(comeco + 0.17);
  });
}
