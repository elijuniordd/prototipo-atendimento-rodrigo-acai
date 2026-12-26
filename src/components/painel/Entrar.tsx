"use client";

import { useState } from "react";
import { Logotipo } from "@/components/marca/Logotipo";
import { api } from "@/lib/api";
import { mensagemDe } from "./chamar";
import { Alerta, Botao, Campo } from "./ui";

export function Entrar() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (!senha) return setErro("Digite a senha.");
    setEnviando(true);
    setErro(null);
    try {
      await api("/api/painel/entrar", { corpo: { senha } });
      // Recarrega a página inteira de propósito: a sessão mudou.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/painel");
    } catch (falha) {
      setErro(mensagemDe(falha));
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <Logotipo />
      <h1 className="mt-6 text-3xl">Painel da loja</h1>
      <form onSubmit={entrar} method="post" className="mt-5 space-y-4" noValidate>
        <Campo
          rotulo="Senha"
          type="password"
          name="senha"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        {erro && <Alerta>{erro}</Alerta>}
        <Botao type="submit" variante="principal" className="w-full" disabled={enviando}>
          {enviando ? "Entrando..." : "Entrar"}
        </Botao>
      </form>
    </main>
  );
}
