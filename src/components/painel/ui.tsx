"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { formatarDinheiro, lerDinheiro } from "@/lib/dinheiro";

export const juntar = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

const VARIANTES = {
  principal: "bg-banana text-polpa font-bold hover:brightness-95",
  marca: "bg-acai text-branco font-semibold hover:bg-polpa",
  contorno: "border border-polpa/30 bg-branco text-polpa font-semibold hover:bg-espuma",
  discreto: "text-acai font-semibold hover:bg-espuma",
  perigo: "border border-morango/50 bg-branco text-morango font-semibold hover:bg-morango/5",
};

type PropsBotao = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: keyof typeof VARIANTES };

export const classesBotao = (variante: keyof typeof VARIANTES = "contorno") =>
  juntar(
    "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-center leading-tight",
    "cursor-pointer disabled:cursor-not-allowed disabled:opacity-55",
    VARIANTES[variante],
  );

export function Botao({ variante, className, type = "button", ...props }: PropsBotao) {
  return <button type={type} className={juntar(classesBotao(variante), className)} {...props} />;
}

const CAIXA =
  "w-full min-h-11 rounded-md border border-polpa/35 bg-branco px-3 py-2 text-base text-polpa aria-[invalid=true]:border-morango";

interface PropsRotulo {
  rotulo: string;
  erro?: string;
  ajuda?: string;
}

function Envelope({ id, rotulo, erro, ajuda, children }: PropsRotulo & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {rotulo}
      </label>
      {children}
      {ajuda && !erro && (
        <p id={`${id}-nota`} className="mt-1 text-sm text-polpa/75">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={`${id}-nota`} role="alert" className="mt-1 text-sm font-semibold text-morango">
          {erro}
        </p>
      )}
    </div>
  );
}

const aria = (id: string, erro?: string, ajuda?: string) => ({
  id,
  "aria-invalid": erro ? true : undefined,
  "aria-describedby": erro || ajuda ? `${id}-nota` : undefined,
});

export function Campo({
  rotulo,
  erro,
  ajuda,
  className,
  ...props
}: PropsRotulo & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Envelope id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <input className={juntar(CAIXA, className)} {...aria(id, erro, ajuda)} {...props} />
    </Envelope>
  );
}

export function AreaTexto({ rotulo, erro, ajuda, ...props }: PropsRotulo & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Envelope id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <textarea rows={2} className={CAIXA} {...aria(id, erro, ajuda)} {...props} />
    </Envelope>
  );
}

export function Selecao({ rotulo, erro, ajuda, ...props }: PropsRotulo & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Envelope id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <select className={CAIXA} {...aria(id, erro, ajuda)} {...props} />
    </Envelope>
  );
}

/** Texto digitado em reais; aceita "12", "12,5", "12,50" e também "12.50". */
export function paraCentavos(texto: string): number | null {
  return lerDinheiro(texto.trim().replace(/^(\d+)\.(\d{1,2})$/, "$1,$2"));
}

export const textoDinheiro = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");

export const ERRO_DINHEIRO = "Digite um valor, por exemplo 12,50.";

/** Campo de dinheiro: o valor fica como texto e é arrumado ao sair do campo. */
export function CampoDinheiro({
  valor,
  onMudar,
  ...props
}: PropsRotulo & {
  valor: string;
  onMudar: (texto: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  const centavos = paraCentavos(valor);
  const erro = props.erro ?? (valor.trim() && centavos === null ? ERRO_DINHEIRO : undefined);
  return (
    <Campo
      {...props}
      erro={erro}
      inputMode="decimal"
      autoComplete="off"
      value={valor}
      onChange={(e) => onMudar(e.target.value)}
      onBlur={() => centavos !== null && onMudar(textoDinheiro(centavos))}
      title={centavos === null ? undefined : formatarDinheiro(centavos)}
    />
  );
}

export function Marcador({
  rotulo,
  marcado,
  onMudar,
  disabled,
}: {
  rotulo: ReactNode;
  marcado: boolean;
  onMudar: (marcado: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-acai"
        checked={marcado}
        disabled={disabled}
        onChange={(e) => onMudar(e.target.checked)}
      />
      <span>{rotulo}</span>
    </label>
  );
}

/** Chave liga/desliga com o estado escrito, para não depender só de cor. */
export function Chave({
  ligada,
  onMudar,
  nome,
  sim = "Disponível",
  nao = "Esgotado",
  disabled,
}: {
  ligada: boolean;
  onMudar: (ligada: boolean) => void;
  nome: string;
  sim?: string;
  nao?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligada}
      aria-label={`${nome}: ${sim}`}
      disabled={disabled}
      onClick={() => onMudar(!ligada)}
      className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-1 text-sm font-semibold disabled:opacity-55"
    >
      <span className={juntar("relative h-6 w-11 rounded-full", ligada ? "bg-folha" : "bg-polpa/30")}>
        <span
          className={juntar(
            "absolute top-0.5 size-5 rounded-full bg-branco transition-[left]",
            ligada ? "left-[22px]" : "left-0.5",
          )}
        />
      </span>
      <span className={juntar("w-20 text-left", !ligada && "text-morango")}>{ligada ? sim : nao}</span>
    </button>
  );
}

/** Diálogo nativo: foco preso, Esc fecha e o foco volta para quem abriu. */
export function Dialogo({
  titulo,
  onFechar,
  children,
  rodape,
  largo,
}: {
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
  rodape?: ReactNode;
  largo?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialogo = ref.current;
    const anterior = document.activeElement as HTMLElement | null;
    dialogo?.showModal();
    return () => {
      dialogo?.close();
      anterior?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onFechar();
      }}
      className={juntar(
        "fixed inset-x-0 bottom-0 top-auto m-0 flex max-h-[92dvh] w-full max-w-none flex-col rounded-t-2xl bg-branco p-0 text-polpa",
        "backdrop:bg-polpa/55 sm:inset-0 sm:m-auto sm:h-fit sm:rounded-2xl",
        largo ? "sm:max-w-2xl" : "sm:max-w-lg",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-polpa/15 px-4 py-2">
        <h2 id={id} className="min-w-0 text-xl">
          {titulo}
        </h2>
        <Botao variante="discreto" onClick={onFechar}>
          Fechar
        </Botao>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
      {rodape && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-polpa/15 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {rodape}
        </div>
      )}
    </dialog>
  );
}

export function Confirmar({
  titulo,
  texto,
  acao,
  onConfirmar,
  onFechar,
}: {
  titulo: string;
  texto: string;
  acao: string;
  onConfirmar: () => void | Promise<void>;
  onFechar: () => void;
}) {
  const [enviando, setEnviando] = useState(false);
  return (
    <Dialogo
      titulo={titulo}
      onFechar={onFechar}
      rodape={
        <>
          <Botao onClick={onFechar}>Voltar</Botao>
          <Botao
            variante="perigo"
            disabled={enviando}
            onClick={async () => {
              setEnviando(true);
              await onConfirmar();
              onFechar();
            }}
          >
            {acao}
          </Botao>
        </>
      }
    >
      <p>{texto}</p>
    </Dialogo>
  );
}

export function Alerta({ children, tom = "erro" }: { children: ReactNode; tom?: "erro" | "ok" | "nota" }) {
  return (
    <div
      role={tom === "erro" ? "alert" : "status"}
      className={juntar(
        "border-l-4 px-3 py-2 font-semibold",
        tom === "erro" && "border-morango bg-morango/8 text-morango",
        tom === "ok" && "border-folha bg-folha/8 text-folha",
        tom === "nota" && "border-acai bg-espuma",
      )}
    >
      {children}
    </div>
  );
}

export function Carregando({ erro, onTentar }: { erro?: string | null; onTentar?: () => void }) {
  if (erro) {
    return (
      <div className="space-y-3 py-6">
        <Alerta>{erro}</Alerta>
        {onTentar && <Botao onClick={onTentar}>Tentar de novo</Botao>}
      </div>
    );
  }
  return (
    <p role="status" className="py-10 text-center text-polpa/75">
      Carregando...
    </p>
  );
}

export function Titulo({ children, acoes }: { children: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl">{children}</h1>
      {acoes}
    </div>
  );
}
