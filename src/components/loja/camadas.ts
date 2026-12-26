/** Como cada cobertura aparece dentro do copo. A textura vem do nome cadastrado no cardápio. */
export type Textura = "graos" | "fatias" | "po" | "calda" | "creme" | "wafer" | "confete" | "liso";
export type Fruta = "banana" | "morango" | "kiwi" | "uva" | "outra";

export interface Camada {
  id: number;
  nome: string;
  cor: string;
  quantidade: number;
}

const semAcento = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const REGRAS: [RegExp, Textura][] = [
  [/confete|granulado|mm|bala|jujuba/, "confete"],
  [/wafer|bis\b|biscoito|bolacha|oreo|brownie|cookie/, "wafer"],
  [/leite em po|po de|cacau|ninho|farinha lactea/, "po"],
  [/condensado|calda|mel\b|cobertura|caramelo|xarope/, "calda"],
  [/creme|nutella|avela|mousse|pasta|doce de leite|sorvete|chantilly/, "creme"],
  [/granola|aveia|amendoim|pacoca|coco|castanha|nozes|sucrilho|cereal|chia|flocos/, "graos"],
  [/banana|morango|kiwi|uva|manga|abacaxi|fruta|cereja|amora|maca|pessego/, "fatias"],
];

export function textura(nome: string): Textura {
  const limpo = semAcento(nome);
  return REGRAS.find(([regra]) => regra.test(limpo))?.[1] ?? "liso";
}

export function fruta(nome: string): Fruta {
  const limpo = semAcento(nome);
  return (["banana", "morango", "kiwi", "uva"] as const).find((f) => limpo.includes(f)) ?? "outra";
}

/** Mistura uma cor "#RRGGBB" com branco (p > 0) ou com a cor polpa (p < 0). */
export function tom(cor: string, p: number): string {
  const alvo = p > 0 ? [255, 255, 255] : [61, 18, 64];
  const n = parseInt(cor.slice(1), 16);
  if (Number.isNaN(n)) return cor;
  const canais = [n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (alvo[i] - c) * Math.abs(p)));
  return `#${canais.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Sequência pseudoaleatória fixa por semente, para o desenho não mudar a cada renderização. */
export function sorteio(semente: number): () => number {
  let s = semente % 2147483647 || 1;
  if (s < 0) s += 2147483646;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/** Ingredientes citados na descrição de um produto pronto, para desenhar o copo dele. */
export function camadasDaReceita(descricao: string): Camada[] {
  const limpo = semAcento(descricao);
  const conhecidos: [string, string][] = [
    ["Banana", "#F2D675"],
    ["Morango", "#D9364C"],
    ["Kiwi", "#8DB33A"],
    ["Uva", "#7A4A8C"],
    ["Granola", "#B9823F"],
    ["Paçoca", "#C79A5B"],
    ["Amendoim", "#A8743D"],
    ["Leite em pó", "#F6EBCB"],
    ["Leite condensado", "#F3DFA8"],
    ["Mel", "#E09A1F"],
  ];
  return conhecidos
    .map(([nome, cor], i) => ({ id: -1 - i, nome, cor, quantidade: 1, posicao: limpo.search(new RegExp(`\\b${semAcento(nome)}\\b`)) }))
    .filter((c) => c.posicao >= 0)
    .sort((a, b) => a.posicao - b.posicao)
    .map(({ posicao: _posicao, ...camada }) => camada);
}
