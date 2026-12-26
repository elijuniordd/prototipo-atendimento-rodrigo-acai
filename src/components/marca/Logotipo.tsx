/** Símbolo da casa: um copo visto de frente com as camadas e a colher. */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path d="M31 16 40 3" stroke="#FFCB2E" strokeWidth="4.500" strokeLinecap="round" />
      <path d="M8 16h32l-4.300 26.500a3.500 3.500 0 0 1-3.500 3H15.800a3.500 3.500 0 0 1-3.500-3Z" fill="#6B1F6E" />
      <path d="M9.700 26.500c5 3.500 9.500-2 14.300 0s9.500 3 14.300-.500l-.900 6c-4.500 3-9-.500-13.400 0s-9 3-13.400.500Z" fill="#fff" />
      <path d="M8 16c2-7 9-8.500 16-8.500S38 9 40 16c-5 3.500-10.500-1-16 0s-11 3.500-16 0Z" fill="#FFCB2E" />
    </svg>
  );
}

/** Nome da loja com o símbolo. A cor do texto vem de `className` (ou do elemento pai). */
export function Logotipo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap font-titulo text-2xl font-extrabold leading-none ${className}`}>
      <Simbolo className="size-[1.4em] shrink-0" />
      Rodrigo Açaí
    </span>
  );
}
