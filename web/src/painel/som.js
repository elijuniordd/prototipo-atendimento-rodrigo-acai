let audio;

/** O navegador só libera som depois de um toque na página. Devolve se já está liberado. */
export function ligarSom() {
  try {
    audio ??= new AudioContext();
    audio.resume();
  } catch { return true; } // aparelho sem suporte: não adianta pedir o toque
  return audio.state === 'running' || !!navigator.userActivation?.hasBeenActive;
}

export function tocar() {
  if (audio?.state !== 'running') return;
  [[0, 660], [0.18, 880], [0.36, 1175]].forEach(([atraso, tom]) => {
    const inicio = audio.currentTime + atraso;
    const nota = audio.createOscillator();
    const volume = audio.createGain();
    nota.frequency.value = tom;
    volume.gain.setValueAtTime(0.35, inicio);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.35);
    nota.connect(volume).connect(audio.destination);
    nota.start(inicio);
    nota.stop(inicio + 0.36);
  });
}
