import { Botao } from "../ui";

export function mover<T>(lista: T[], de: number, passo: -1 | 1): T[] {
  const para = de + passo;
  if (para < 0 || para >= lista.length) return lista;
  const nova = [...lista];
  [nova[de], nova[para]] = [nova[para], nova[de]];
  return nova;
}

export function Ordem({
  nome,
  indice,
  total,
  onMover,
  disabled,
}: {
  nome: string;
  indice: number;
  total: number;
  onMover: (passo: -1 | 1) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex shrink-0">
      {([-1, 1] as const).map((passo) => (
        <Botao
          key={passo}
          variante="discreto"
          className="!px-0"
          aria-label={`${passo < 0 ? "Subir" : "Descer"} ${nome}`}
          disabled={disabled || (passo < 0 ? indice === 0 : indice === total - 1)}
          onClick={() => onMover(passo)}
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d={passo < 0 ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
          </svg>
        </Botao>
      ))}
    </div>
  );
}
