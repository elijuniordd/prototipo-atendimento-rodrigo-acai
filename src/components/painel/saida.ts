"use client";

import { useEffect } from "react";

/** Telas com alterações não salvas. A moldura consulta antes de navegar. */
const pendentes = new Set<symbol>();

export const haAlteracoes = () => pendentes.size > 0;
export const esquecerAlteracoes = () => pendentes.clear();

export function useAlteracoesNaoSalvas(sujo: boolean): void {
  useEffect(() => {
    if (!sujo) return;
    const marca = Symbol();
    pendentes.add(marca);
    const avisar = (e: BeforeUnloadEvent) => {
      if (pendentes.has(marca)) e.preventDefault();
    };
    window.addEventListener("beforeunload", avisar);
    return () => {
      pendentes.delete(marca);
      window.removeEventListener("beforeunload", avisar);
    };
  }, [sujo]);
}
