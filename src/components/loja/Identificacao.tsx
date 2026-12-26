"use client";

import { useState } from "react";
import { api, ErroApi } from "@/lib/api";
import { normalizarTelefone } from "@/lib/telefone";
import type { Eu } from "@/lib/tipos";
import { mascaraTelefone } from "./formato";
import { Alerta, Campo } from "./ui";

export interface DadosIdentificacao {
  nome: string;
  telefone: string;
}

export function errosIdentificacao({ nome, telefone }: DadosIdentificacao): Record<string, string> {
  const erros: Record<string, string> = {};
  if (nome.trim().length < 2) erros.nome = "Informe o seu nome.";
  if (!normalizarTelefone(telefone)) erros.telefone = "Informe um telefone válido com DDD.";
  return erros;
}

export function CamposIdentificacao({
  dados,
  aoMudar,
  erros,
}: {
  dados: DadosIdentificacao;
  aoMudar: (dados: DadosIdentificacao) => void;
  erros: Record<string, string>;
}) {
  return (
    <div className="space-y-3">
      <Campo
        rotulo="Telefone com DDD"
        name="telefone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="(11) 91234-5678"
        value={dados.telefone}
        onChange={(e) => aoMudar({ ...dados, telefone: mascaraTelefone(e.target.value) })}
        erro={erros.telefone}
      />
      <Campo
        rotulo="Seu nome"
        name="nome"
        autoComplete="name"
        maxLength={60}
        value={dados.nome}
        onChange={(e) => aoMudar({ ...dados, nome: e.target.value })}
        erro={erros.nome}
      />
    </div>
  );
}

export const entrar = (dados: DadosIdentificacao) =>
  api<Eu>("/api/entrar", { corpo: { nome: dados.nome.trim(), telefone: dados.telefone } });

/** Formulário usado em /entrar e na conta de quem ainda não se identificou. */
export function FormularioEntrar({ aoEntrar }: { aoEntrar: (eu: Eu) => void }) {
  const [dados, setDados] = useState<DadosIdentificacao>({ nome: "", telefone: "" });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const problemas = errosIdentificacao(dados);
        setErros(problemas);
        setFalha(null);
        if (Object.keys(problemas).length) return;
        setEnviando(true);
        try {
          aoEntrar(await entrar(dados));
        } catch (erro) {
          setFalha(erro instanceof ErroApi ? erro.mensagem : "Algo deu errado. Tente de novo.");
          if (erro instanceof ErroApi && erro.campos) setErros(erro.campos);
        } finally {
          setEnviando(false);
        }
      }}
    >
      <CamposIdentificacao dados={dados} aoMudar={setDados} erros={erros} />
      {falha && <Alerta>{falha}</Alerta>}
      <button type="submit" className="botao botao-principal w-full" disabled={enviando}>
        {enviando ? "Entrando" : "Entrar"}
      </button>
    </form>
  );
}
