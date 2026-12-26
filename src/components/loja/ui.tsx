"use client";

import Link from "next/link";
import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Desenho } from "@/components/marca/Desenho";
import { Logotipo } from "@/components/marca/Logotipo";
import type { Ilustracao } from "@/lib/tipos";

/** Cabeçalho das telas internas. */
export function Topo({ voltar = "/", rotuloVoltar = "Cardápio" }: { voltar?: string; rotuloVoltar?: string }) {
  return (
    <header className="bg-polpa text-branco">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logotipo className="text-[1.375rem]" />
        </Link>
        <Link href={voltar} className="inline-flex min-h-11 items-center gap-1 font-semibold">
          <Seta className="size-5" />
          {rotuloVoltar}
        </Link>
      </div>
    </header>
  );
}

export function Seta({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Campo({
  rotulo,
  erro,
  ajuda,
  className = "",
  ...props
}: { rotulo: string; erro?: string; ajuda?: string; className?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {rotulo}
      </label>
      <input id={id} className="campo" aria-invalid={erro ? true : undefined} aria-describedby={erro || ajuda ? `${id}-d` : undefined} {...props} />
      {(erro || ajuda) && (
        <p id={`${id}-d`} className={`mt-1 text-sm ${erro ? "font-semibold text-morango" : "text-acai"}`}>
          {erro || ajuda}
        </p>
      )}
    </div>
  );
}

export function AreaTexto({ rotulo, ...props }: { rotulo: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {rotulo}
      </label>
      <textarea id={id} rows={2} className="campo resize-y" {...props} />
    </div>
  );
}

export function Passo({ valor, nome, aoMudar, minimo = 0, maximo, compacto }: { valor: number; nome: string; aoMudar: (v: number) => void; minimo?: number; maximo: number; compacto?: boolean }) {
  const botao = "grid size-11 place-items-center rounded-full text-acai disabled:opacity-30";
  return (
    <div className={`inline-flex shrink-0 items-center rounded-full ${compacto && valor === 0 ? "" : "bg-espuma"}`}>
      {(!compacto || valor > 0) && (
        <>
          <button type="button" className={botao} disabled={valor <= minimo} onClick={() => aoMudar(valor - 1)} aria-label={`Tirar ${nome}`}>
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
              <path d="M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </button>
          <span className="min-w-6 text-center font-bold tabular-nums">
            <span className="sr-only">{nome}: </span>
            {valor}
          </span>
        </>
      )}
      <button type="button" className={`${botao} ${compacto && valor === 0 ? "bg-espuma" : ""}`} disabled={valor >= maximo} onClick={() => aoMudar(valor + 1)} aria-label={`Adicionar ${nome}`}>
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export function Miniatura({ imagemUrl, ilustracao, cores, className = "" }: { imagemUrl?: string | null; ilustracao: Ilustracao; cores?: string[]; className?: string }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-xl bg-espuma ${className}`}>
      {imagemUrl ? (
        // A imagem vem da própria API, já reduzida no envio.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imagemUrl} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Desenho ilustracao={ilustracao} cores={cores} className="size-full p-1.5" />
      )}
    </span>
  );
}

export function Vazio({ titulo, texto, children }: { titulo: string; texto: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-14 text-center">
      <Desenho ilustracao="copo" className="size-32" />
      <h2 className="mt-4 text-2xl">{titulo}</h2>
      <p className="mt-2">{texto}</p>
      <div className="mt-6 flex flex-col items-center gap-2">{children}</div>
    </div>
  );
}

export function Carregando({ texto = "Carregando" }: { texto?: string }) {
  return (
    <div role="status" className="mx-auto max-w-xl px-4 py-8">
      <span className="sr-only">{texto}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="mb-4 h-20 animate-pulse rounded-xl bg-espuma" />
      ))}
    </div>
  );
}

export function Alerta({ children, tom = "erro" }: { children: ReactNode; tom?: "erro" | "aviso" }) {
  return (
    <div role={tom === "erro" ? "alert" : "status"} className={`rounded-xl border-l-4 px-4 py-3 ${tom === "erro" ? "border-morango bg-[#fdeef1] font-semibold text-[#8f1530]" : "border-banana bg-[#fff7dc]"}`}>
      {children}
    </div>
  );
}
