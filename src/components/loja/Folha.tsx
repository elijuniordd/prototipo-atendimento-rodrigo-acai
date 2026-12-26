"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Folha que sobe no celular e janela central no desktop. O <dialog> nativo prende o foco e trata o Esc. */
export function Folha({
  rotulo,
  aoFechar,
  children,
  className = "",
}: {
  rotulo: string;
  aoFechar: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    const anterior = document.activeElement as HTMLElement | null;
    if (!dialogo.open) dialogo.showModal();
    return () => {
      dialogo.close();
      anterior?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={rotulo}
      className={`folha ${className}`}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClose={() => {
        // O navegador pode fechar sem avisar antes (Esc repetido); o endereço precisa acompanhar.
        if (!ref.current?.open) aoFechar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      {children}
    </dialog>
  );
}

export function BotaoFechar({ aoFechar, className = "" }: { aoFechar: () => void; className?: string }) {
  return (
    <button type="button" onClick={aoFechar} className={`grid size-11 place-items-center rounded-full bg-espuma ${className}`} aria-label="Fechar">
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </button>
  );
}
