"use client";

import Link from "next/link";
import { Topo, Vazio } from "@/components/loja/ui";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <Topo />
      <main>
        <h1 className="sr-only">Algo deu errado</h1>
        <Vazio titulo="Algo deu errado" texto="Não conseguimos abrir esta página agora. Tente de novo em instantes.">
          <button type="button" className="botao botao-principal" onClick={reset}>
            Tentar de novo
          </button>
          <Link href="/" className="botao-texto">
            Ir para o cardápio
          </Link>
        </Vazio>
      </main>
    </>
  );
}
