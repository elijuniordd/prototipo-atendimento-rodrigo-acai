import type { Ilustracao } from "@/lib/tipos";

/** Cores de cobertura usadas quando o produto não informa as suas. */
const PADRAO = ["#F2D675", "#D9364C", "#B9823F"];

const ACAI = "#4A1550";
const ACAI_CLARO = "#6B1F6E";
const TRACO = "#3D1240";
const VIDRO = "#F5F0F8";

interface Props {
  ilustracao: Ilustracao;
  /** Cores das coberturas, da esquerda para a direita. */
  cores?: string[];
  className?: string;
}

/** Desenho do produto para quando não há foto. Decorativo: o nome ao lado já o descreve. */
export function Desenho({ ilustracao, cores, className }: Props) {
  const [a, b, c] = [0, 1, 2].map((i) => cores?.[i % (cores.length || 1)] ?? PADRAO[i]);
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">
      {ilustracao === "copo" && <Copo a={a} b={b} c={c} />}
      {ilustracao === "barca" && <Barca a={a} b={b} c={c} />}
      {ilustracao === "tigela" && <Tigela a={a} b={b} c={c} />}
      {ilustracao === "vitamina" && <Vitamina a={a} />}
      {ilustracao === "garrafa" && <Garrafa />}
    </svg>
  );
}

type Cores = { a: string; b: string; c: string };

const Sombra = ({ rx }: { rx: number }) => <ellipse cx="60" cy="110" rx={rx} ry="5" fill="#E7DDEC" />;

/** Rodela de fruta com miolo. */
function Rodela({ x, y, r, cor }: { x: number; y: number; r: number; cor: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={cor} />
      <circle cx={x} cy={y} r={r * 0.62} fill="#fff" opacity=".35" />
      <circle cx={x - r * 0.22} cy={y} r={r * 0.1} fill={TRACO} opacity=".55" />
      <circle cx={x + r * 0.2} cy={y - r * 0.18} r={r * 0.1} fill={TRACO} opacity=".55" />
      <circle cx={x + r * 0.12} cy={y + r * 0.24} r={r * 0.1} fill={TRACO} opacity=".55" />
    </g>
  );
}

function Graos({ pontos, cor }: { pontos: [number, number][]; cor: string }) {
  return (
    <g fill={cor}>
      {pontos.map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="3.6" ry="2.6" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} />
      ))}
    </g>
  );
}

function Copo({ a, b, c }: Cores) {
  return (
    <>
      <Sombra rx={30} />
      <path d="M77 46 96 8" stroke={c} strokeWidth="7" strokeLinecap="round" />
      <path d="M28 40h64l-9 64a6 6 0 0 1-6 5H43a6 6 0 0 1-6-5Z" fill={VIDRO} />
      <path d="M31 58h58l-6.5 46a5.500 5.500 0 0 1-5.500 4.500H43a5.500 5.500 0 0 1-5.500-4.500Z" fill={ACAI} />
      <path d="M31 58c10 7 18-3 29 2s18 4 29-2l-1 9c-9 5-18-2-28 1s-19 4-28-1Z" fill={a} />
      <path d="M34 80c9-4 16 4 26 1s17-2 26 0l-1 7c-8-2-15 4-25 2s-16-5-25-2Z" fill={b} />
      <path d="M31 46c6-12 20-14 29-12s22-2 29 12l-1 11c-9 6-18-2-28 0s-20 7-28-1Z" fill={ACAI_CLARO} />
      <Rodela x={46} y={38} r={9} cor={a} />
      <Rodela x={72} y={39} r={8} cor={b} />
      <Graos cor={c} pontos={[[56, 36], [61, 42], [64, 33], [35, 46], [84, 46], [58, 48]]} />
      <path d="M28 40h64l-9 64a6 6 0 0 1-6 5H43a6 6 0 0 1-6-5Z" fill="none" stroke={TRACO} strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M37 53l5 42" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" opacity=".55" />
    </>
  );
}

function Barca({ a, b, c }: Cores) {
  return (
    <>
      <Sombra rx={48} />
      <path d="M22 68c4-20 20-24 30-20 8-10 26-8 32 2 8-4 16 4 18 18Z" fill={ACAI} />
      <Rodela x={36} y={60} r={9} cor={a} />
      <Rodela x={55} y={53} r={10} cor={b} />
      <Rodela x={76} y={57} r={9} cor={a} />
      <Rodela x={91} y={65} r={7} cor={b} />
      <Graos cor={c} pontos={[[46, 64], [51, 68], [66, 62], [68, 68], [84, 69], [28, 66], [62, 45], [42, 50]]} />
      <path d="M6 66h108c-4 26-22 40-54 40S10 92 6 66Z" fill="#E7B66B" stroke={TRACO} strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M16 80c24 8 64 8 88 0" fill="none" stroke="#B9823F" strokeWidth="2.500" strokeLinecap="round" />
      <path d="M28 93c18 6 46 6 64 0" fill="none" stroke="#B9823F" strokeWidth="2.500" strokeLinecap="round" />
    </>
  );
}

function Tigela({ a, b, c }: Cores) {
  return (
    <>
      <Sombra rx={36} />
      <path d="M74 56 98 24" stroke={c} strokeWidth="7" strokeLinecap="round" />
      <path d="M20 62c2-22 20-30 40-28s38 8 40 28Z" fill={ACAI} />
      <Rodela x={41} y={49} r={10} cor={a} />
      <Rodela x={62} y={43} r={9} cor={b} />
      <Rodela x={80} y={53} r={8} cor={a} />
      <Graos cor={c} pontos={[[52, 55], [58, 58], [67, 56], [30, 56], [90, 59], [49, 40]]} />
      <path d="M14 60h92c-2 28-20 46-46 46S16 88 14 60Z" fill={VIDRO} stroke={TRACO} strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M23 70c2 12 8 21 17 27" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M17 74c26 10 60 10 86 0" fill="none" stroke={ACAI_CLARO} strokeWidth="2" opacity=".35" />
    </>
  );
}

function Vitamina({ a }: { a: string }) {
  return (
    <>
      <Sombra rx={26} />
      <path d="M68 40 78 6h14" fill="none" stroke="#C8203F" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M36 30h48l-7 74a6 6 0 0 1-6 5H49a6 6 0 0 1-6-5Z" fill={VIDRO} />
      <path d="M38 46c8-4 14 3 22 1s16-4 22 0l-5.500 58a5 5 0 0 1-5 4.500H49a5 5 0 0 1-5-4.500Z" fill="#8E4A94" />
      <path d="M38 46c8-4 14 3 22 1s16-4 22 0l-.800 8c-7-3-13 3-21 2s-14-5-21-1Z" fill="#C9A3CD" />
      <Rodela x={38} y={31} r={11} cor={a} />
      <path d="M36 30h48l-7 74a6 6 0 0 1-6 5H49a6 6 0 0 1-6-5Z" fill="none" stroke={TRACO} strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M45 56l4 40" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" opacity=".55" />
    </>
  );
}

function Garrafa() {
  const contorno = "M51 16h18v12c0 6 11 12 11 24v50a7 7 0 0 1-7 7H47a7 7 0 0 1-7-7V52c0-12 11-18 11-24Z";
  return (
    <>
      <Sombra rx={25} />
      <path d={contorno} fill="#E4F2FA" />
      <path d="M41 62h38v26H41Z" fill="#2F7FC1" />
      <path d="M60 68c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10Z" fill="#fff" />
      <path d={contorno} fill="none" stroke={TRACO} strokeWidth="2.500" strokeLinejoin="round" />
      <rect x="50" y="8" width="20" height="9" rx="2" fill={ACAI_CLARO} />
      <path d="M47 54v44" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </>
  );
}
