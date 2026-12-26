"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { fruta, sorteio, textura, tom, type Camada } from "./camadas";

export type Forma = "copo" | "tigela" | "barca" | "vitamina";

const ACAI = "#4A1550";
const COPO = "M34 46H206L183 270Q181 284 167 284H73Q59 284 57 270Z";

interface Geometria {
  /** Área que o conteúdo pode ocupar. */
  recorte: string;
  /** Contorno do recipiente. */
  contorno: string;
  topo: number;
  fundo: number;
  /** Trecho horizontal onde as texturas são espalhadas. */
  de: number;
  ate: number;
}

const FORMAS: Record<Forma, Geometria> = {
  copo: { recorte: COPO, contorno: COPO, topo: 54, fundo: 284, de: 42, ate: 198 },
  vitamina: { recorte: COPO, contorno: COPO, topo: 64, fundo: 284, de: 42, ate: 198 },
  tigela: {
    recorte: "M18 132C26 48 214 48 222 132C218 222 180 276 120 276S22 222 18 132Z",
    contorno: "M18 132H222C218 222 180 276 120 276S22 222 18 132Z",
    topo: 76,
    fundo: 276,
    de: 30,
    ate: 210,
  },
  barca: {
    recorte: "M4 160C30 56 210 56 236 160C226 236 184 270 120 270S14 236 4 160Z",
    contorno: "M4 160C50 188 190 188 236 160C226 236 184 270 120 270S14 236 4 160Z",
    topo: 94,
    fundo: 270,
    de: 22,
    ate: 218,
  },
};

/** Borda de cima ondulada, descendo até sair do desenho. */
function onda(fase: number, altura: number): string {
  let d = `M-10 ${(Math.sin(fase) * altura).toFixed(1)}`;
  for (let i = 1; i <= 6; i++) {
    const x = -10 + i * 44;
    const y = Math.sin(fase + i * 2.1) * altura;
    d += `S${x - 22} ${y.toFixed(1)} ${x} ${y.toFixed(1)}`;
  }
  return `${d}V330H-10Z`;
}

function Textura({ camada, altura, de, ate }: { camada: Camada; altura: number; de: number; ate: number }) {
  const tipo = textura(camada.nome);
  const ale = sorteio(Math.abs(camada.id) * 7919 + 13);
  const { cor } = camada;
  const largura = ate - de;
  const faixa = Math.max(altura - 5, 3);
  const pontos = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      i,
      x: de + ((i + ale() * 0.8) * largura) / n,
      y: 4 + ale() * faixa,
      a: ale(),
    }));

  if (tipo === "graos") {
    return (
      <g>
        {pontos(Math.round(altura * 1.3) + 14).map(({ i, x, y, a }) => (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx={2.6 + a * 2.6}
            ry={1.8 + a * 1.4}
            fill={i % 3 === 0 ? tom(cor, 0.45) : tom(cor, -0.28)}
            transform={`rotate(${Math.round(a * 180)} ${x.toFixed(1)} ${y.toFixed(1)})`}
          />
        ))}
      </g>
    );
  }
  if (tipo === "po") {
    return (
      <g>
        {pontos(Math.round(altura * 3) + 30).map(({ i, x, y, a }) => (
          <circle key={i} cx={x} cy={y - 2} r={0.8 + a * 1.5} fill={i % 2 ? "#FFFFFF" : tom(cor, -0.18)} />
        ))}
      </g>
    );
  }
  if (tipo === "confete") {
    const cores = [cor, "#D9364C", "#FFCB2E", "#23733F", "#FFFFFF"];
    return (
      <g>
        {pontos(Math.round(altura / 3) + 10).map(({ i, x, y }) => (
          <circle key={i} cx={x} cy={y} r={Math.min(4.5, altura / 3)} fill={cores[i % cores.length]} />
        ))}
      </g>
    );
  }
  if (tipo === "wafer") {
    const h = Math.min(13, Math.max(7, altura - 4));
    return (
      <g>
        {pontos(7).map(({ i, x, a }) => (
          <g key={i} transform={`translate(${x.toFixed(1)} ${(altura / 2 + (a - 0.5) * 4).toFixed(1)}) rotate(${Math.round((a - 0.5) * 36)})`}>
            <rect x={-12} y={-h / 2} width={24} height={h} rx={1.5} fill="#E3B46B" />
            <rect x={-12} y={-h / 6} width={24} height={h / 3} fill={tom(cor, -0.2)} />
            <path d={`M-6 ${-h / 2}V${h / 2}M0 ${-h / 2}V${h / 2}M6 ${-h / 2}V${h / 2}`} stroke="#9A6A2E" strokeWidth=".8" opacity=".6" />
          </g>
        ))}
      </g>
    );
  }
  if (tipo === "fatias") {
    const qual = fruta(camada.nome);
    const r = Math.min(13, Math.max(5.5, altura * 0.46));
    const n = Math.max(5, Math.round(largura / (r * 2.6)));
    return (
      <g>
        {pontos(n).map(({ i, x, a }) => {
          const y = altura / 2 + (a - 0.5) * 3;
          const giro = Math.round((a - 0.5) * 70);
          return (
            <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${giro})`}>
              {qual === "banana" && (
                <>
                  <circle r={r} fill="#FBEFC0" stroke="#D9B23F" strokeWidth="1.4" />
                  <circle r={r * 0.45} fill="none" stroke="#E0C266" strokeWidth="1" />
                  <path d={`M0 ${-r * 0.3}v.1M${r * 0.27} ${r * 0.16}v.1M${-r * 0.27} ${r * 0.16}v.1`} stroke="#8A6A22" strokeWidth={r * 0.22} strokeLinecap="round" />
                </>
              )}
              {qual === "morango" && (
                <>
                  <path d={`M0 ${r}C${-r * 1.5} ${r * 0.1} ${-r} ${-r} 0 ${-r * 0.55}C${r} ${-r} ${r * 1.5} ${r * 0.1} 0 ${r}Z`} fill={tom(cor, -0.08)} />
                  <path d={`M0 ${r * 0.62}C${-r * 0.8} 0 ${-r * 0.55} ${-r * 0.5} 0 ${-r * 0.2}C${r * 0.55} ${-r * 0.5} ${r * 0.8} 0 0 ${r * 0.62}Z`} fill={tom(cor, 0.55)} />
                  <path d={`M0 ${-r * 0.1}V${r * 0.4}`} stroke={tom(cor, 0.15)} strokeWidth="1.4" />
                </>
              )}
              {qual === "kiwi" && (
                <>
                  <circle r={r} fill="#8DB33A" stroke="#6D8F23" strokeWidth="1.2" />
                  <circle r={r * 0.34} fill="#F3F6D8" />
                  {Array.from({ length: 8 }, (_, k) => (
                    <circle key={k} cx={Math.cos((k * Math.PI) / 4) * r * 0.58} cy={Math.sin((k * Math.PI) / 4) * r * 0.58} r={r * 0.09} fill="#23240F" />
                  ))}
                </>
              )}
              {(qual === "uva" || qual === "outra") && (
                <>
                  <ellipse rx={r} ry={r * 0.8} fill={tom(cor, 0.18)} stroke={tom(cor, -0.3)} strokeWidth="1.2" />
                  <ellipse cx={-r * 0.35} cy={-r * 0.3} rx={r * 0.28} ry={r * 0.16} fill="#fff" opacity=".7" />
                </>
              )}
            </g>
          );
        })}
      </g>
    );
  }
  if (tipo === "creme") {
    const meio = altura / 2 + 1;
    return (
      <g fill="none" strokeLinecap="round">
        <path d={`M${de} ${meio}q20 ${-altura * 0.35} 40 0t40 0t40 0t40 0`} stroke={tom(cor, 0.3)} strokeWidth={Math.max(2, altura * 0.18)} />
        <path d={`M${de + 24} ${meio + altura * 0.22}q18 ${altura * 0.2} 36 0M${de + 100} ${meio + altura * 0.2}q18 ${altura * 0.2} 36 0`} stroke={tom(cor, -0.18)} strokeWidth="2" />
      </g>
    );
  }
  if (tipo === "calda") {
    return (
      <path
        d={`M${de + 12} 5q22 4 44 0M${de + 78} 6q14 3 28 0M${ate - 34} 5h12`}
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".65"
      />
    );
  }
  return null;
}

/** Fios de calda que escorrem por cima das camadas de baixo, junto ao vidro. */
function Escorridos({ camada, altura, de, ate }: { camada: Camada; altura: number; de: number; ate: number }) {
  const ale = sorteio(Math.abs(camada.id) * 31 + 5);
  return (
    <g stroke={camada.cor} strokeLinecap="round" fill={camada.cor}>
      {[0.07, 0.3, 0.66, 0.9].map((p, i) => {
        const x = de + (ate - de) * p + ale() * 8;
        const fim = altura + 2 + ale() * 10;
        return (
          <g key={i}>
            <path d={`M${x} ${altura * 0.5}V${fim}`} strokeWidth="6.5" />
            <circle cx={x} cy={fim} r="3.8" stroke="none" />
          </g>
        );
      })}
    </g>
  );
}

type Vista = Camada & { saindo: boolean };

/** Mantém por um instante as camadas retiradas, para que saiam com animação. */
function useCamadasComSaida(camadas: Camada[]) {
  const assinatura = camadas.map((c) => `${c.id}:${c.quantidade}:${c.cor}`).join(",");
  const [estado, setEstado] = useState<{ assinatura: string; lista: Vista[] }>(() => ({
    assinatura,
    lista: camadas.map((c) => ({ ...c, saindo: false })),
  }));
  if (estado.assinatura !== assinatura) {
    const lista: Vista[] = camadas.map((c) => ({ ...c, saindo: false }));
    estado.lista.forEach((antiga, i) => {
      if (!camadas.some((c) => c.id === antiga.id)) lista.splice(i, 0, { ...antiga, saindo: true });
    });
    setEstado({ assinatura, lista });
  }
  const remover = (id: number) =>
    setEstado((e) => ({ ...e, lista: e.lista.filter((c) => !(c.saindo && c.id === id)) }));
  return [estado.lista, remover] as const;
}

const deslocar = (y: number): CSSProperties => ({ transform: `translateY(${y.toFixed(1)}px)` });

interface Props {
  forma?: Forma;
  camadas: Camada[];
  /** Tamanho relativo do recipiente (1 é o maior). */
  escala?: number;
  /** Quanto do recipiente está cheio, de 0 a 1. */
  nivel?: number;
  colher?: boolean;
  className?: string;
}

/** O copo que se monta: açaí embaixo e uma camada por cobertura escolhida. Decorativo. */
export function CopoMontado({ forma = "copo", camadas, escala = 1, nivel = 1, colher = true, className }: Props) {
  const id = useId();
  const g = FORMAS[forma];
  const [lista, remover] = useCamadasComSaida(camadas);

  const util = (g.fundo - g.topo) * Math.min(Math.max(nivel, 0), 1);
  const ativas = lista.filter((c) => !c.saindo);
  const peso = ativas.reduce((s, c) => s + 1 + (c.quantidade - 1) * 0.6, 0);
  // Poucas camadas ficam altas; muitas dividem o espaço sem engolir o açaí.
  const unidade = peso ? Math.min(30, (util * 0.64) / peso) : 30;
  const base = Math.max(util - unidade * peso, util * 0.36);

  const desenhadas: { camada: Vista; altura: number; y: number; indice: number }[] = [];
  let superficie = g.fundo - base;
  for (const [indice, camada] of lista.entries()) {
    const altura = unidade * (1 + (camada.quantidade - 1) * 0.6);
    const y = superficie - altura;
    if (!camada.saindo) superficie = y;
    desenhadas.push({ camada, altura, y, indice });
  }

  const grupo = (camada: Vista, y: number, filhos: ReactNode) => (
    <g key={camada.id} className="camada" style={deslocar(y)}>
      <g
        className={camada.saindo ? "camada-sai" : "camada-entra"}
        onAnimationEnd={camada.saindo ? () => remover(camada.id) : undefined}
      >
        {filhos}
      </g>
    </g>
  );

  const reto = forma === "copo" || forma === "vitamina";

  return (
    <svg viewBox="0 0 240 300" className={className} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id}>
          <path d={g.recorte} />
        </clipPath>
      </defs>
      <ellipse cx="120" cy="288" rx={reto ? 72 : 86} ry="8" fill="#E4D8EA" />
      <g className="recipiente" style={{ transform: `scale(${escala})`, transformOrigin: "120px 284px" }}>
        {colher && forma !== "vitamina" && (
          <g className="camada" style={deslocar(Math.max(0, superficie - g.topo) * 0.6)}>
            <path d="M160 110 208 22" stroke="#FFCB2E" strokeWidth="11" strokeLinecap="round" />
            <ellipse cx="210" cy="18" rx="10" ry="15" transform="rotate(29 210 18)" fill="#FFCB2E" />
          </g>
        )}
        {forma === "vitamina" && <path d="M128 200 162 20l34-6" fill="none" stroke="#C8203F" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />}
        <path d={g.contorno} fill="#F5F0F8" />
        <g clipPath={`url(#${id})`}>
          {/* A de cima é pintada primeiro: cada camada de baixo cobre a sobra da anterior. */}
          {[...desenhadas].reverse().map(({ camada, altura, y, indice }) =>
            grupo(
              camada,
              y,
              <>
                <path d={onda(indice * 1.7 + 0.6, Math.min(3.5, altura / 5))} fill={camada.cor} stroke={tom(camada.cor, -0.25)} strokeWidth="1.2" />
                <Textura camada={camada} altura={altura} de={g.de} ate={g.ate} />
              </>,
            ),
          )}
          <g className="camada" style={deslocar(g.fundo - base)}>
            <g className="camada-enche">
              <path d={onda(2.4, 4)} fill={ACAI} />
              <path d={onda(0.4, 7)} fill="#5B1A61" transform={`translate(0 ${Math.max(14, base * 0.45)})`} />
              {nivel > 0 &&
                Array.from({ length: 26 }, (_, i) => {
                  const ale = sorteio(i * 97 + 11);
                  return <circle key={i} cx={g.de + ale() * (g.ate - g.de)} cy={8 + ale() * Math.max(base - 10, 4)} r={1 + ale() * 2} fill="#8B3A8F" opacity=".7" />;
                })}
            </g>
          </g>
          {desenhadas
            .filter(({ camada }) => textura(camada.nome) === "calda")
            .map(({ camada, altura, y }) => grupo(camada, y, <Escorridos camada={camada} altura={altura} de={g.de} ate={g.ate} />))}
        </g>
        <path d={g.contorno} fill="none" stroke="#3D1240" strokeWidth="3" strokeLinejoin="round" opacity=".85" />
        {forma === "tigela" && (
          <>
            <path d="M82 272h76l8 13H74Z" fill="#fff" stroke="#3D1240" strokeWidth="3" strokeLinejoin="round" />
            <rect x="10" y="126" width="220" height="12" rx="6" fill="#fff" stroke="#3D1240" strokeWidth="3" />
          </>
        )}
        {forma === "barca" && (
          <>
            {/* Casco de madeira: deixa o açaí à vista por cima e apoia embaixo. */}
            <path d="M13 200C52 226 188 226 227 200C212 248 176 270 120 270S28 248 13 200Z" fill="#E7B66B" stroke="#3D1240" strokeWidth="3" />
            <path d="M36 232c42 18 126 18 168 0M60 252c30 10 90 10 120 0" fill="none" stroke="#B9823F" strokeWidth="4" strokeLinecap="round" />
            <path d="M4 160C50 188 190 188 236 160" fill="none" stroke="#B9823F" strokeWidth="9" strokeLinecap="round" />
          </>
        )}
        {reto ? (
          <>
            <rect x="27" y="39" width="186" height="11" rx="5.5" fill="#fff" stroke="#3D1240" strokeWidth="3" opacity=".9" />
            <path d="M48 66 66 248" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".38" />
            <path d="M63 66l3 30" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".38" />
          </>
        ) : (
          forma === "tigela" && <path d="M36 152c6 46 30 80 60 94" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".38" />
        )}
      </g>
    </svg>
  );
}
