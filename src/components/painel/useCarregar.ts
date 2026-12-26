"use client";

import { useCallback, useEffect, useState } from "react";
import { chamar, mensagemDe } from "./chamar";

/** Carrega um GET do painel e guarda dados, erro e uma forma de recarregar. */
export function useCarregar<T>(url: string) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    chamar<T>(url)
      .then((d) => {
        if (!ativo) return;
        setDados(d);
        setErro(null);
      })
      .catch((e: unknown) => {
        if (ativo) setErro(mensagemDe(e));
      });
    return () => {
      ativo = false;
    };
  }, [url, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { dados, erro, recarregar, setDados };
}
