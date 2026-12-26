import { useEffect, useRef } from 'react';

/** Repete a função a cada intervalo, só com a página visível, e na hora em que a pessoa volta para ela. */
export function useAtualizacao(funcao, intervalo, ligado = true, emSegundoPlano = false) {
  const atual = useRef(funcao);
  atual.current = funcao;
  useEffect(() => {
    if (!ligado) return undefined;
    let vivo = true;
    let relogio;
    let rodando = false;
    const rodar = async () => {
      clearTimeout(relogio);
      if (rodando) return;
      rodando = true;
      try { if (emSegundoPlano || !document.hidden) await atual.current(); } finally {
        rodando = false;
        if (vivo) relogio = setTimeout(rodar, intervalo);
      }
    };
    const aoVoltar = () => { if (!document.hidden) rodar(); };
    rodar();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      vivo = false;
      clearTimeout(relogio);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [intervalo, ligado, emSegundoPlano]);
}

export const horaDe = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dataDe = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}
