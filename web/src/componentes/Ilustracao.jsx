import { useId } from 'react';
import { normalizar } from '@/formato.js';

/* Desenhos do cardápio. O copo é "vivo": recebe as coberturas escolhidas e o quanto está cheio. */

const FORMAS = {
  granola: (i) => <ellipse rx="5" ry="3" fill={i % 3 ? '#d9983f' : '#a9662a'} />,
  banana: () => <><circle r="9.5" fill="#fff1a8" stroke="#eec63d" strokeWidth="2" /><path d="M-2-2 0 0l3-1M0 0v3" stroke="#c99b2a" strokeWidth="1.4" fill="none" strokeLinecap="round" /></>,
  morango: () => <><path d="M0 10C-9 4-10-5-5-8c3-1.6 8-1.6 10 0 5 3 4 12-5 18z" fill="#e0303f" /><path d="M-6-8 0-5l6-3-3-3h-6z" fill="#2c8f4d" /><g fill="#ffd97a"><circle cx="-3" cy="-1" r=".9" /><circle cx="3" cy="-1" r=".9" /><circle cy="4" r=".9" /></g></>,
  kiwi: () => <><circle r="9" fill="#7dbb3c" stroke="#5a7a2a" strokeWidth="2" /><circle r="3" fill="#eef6c8" /></>,
  uva: () => <><circle r="7" fill="#7fae3b" /><circle cx="-2" cy="-2" r="2" fill="#c6df8f" /></>,
  coco: () => <rect x="-6" y="-1.5" width="12" height="3" rx="1.5" fill="#fff" />,
  pacoca: (i) => <path d={i % 2 ? 'M-4-3 3-4 5 2-2 4z' : 'M-3-2 2-3 3 2-2 2z'} fill="#dcae6a" />,
  amendoim: () => <ellipse rx="5" ry="3.6" fill="#e2b877" stroke="#b9823e" strokeWidth="1" />,
  confete: (i) => <circle r="4.2" fill={['#e0303f', '#2f7fd6', '#ffc928', '#2c8f4d', '#f07d1f'][i % 5]} />,
  po: () => <circle r="2.4" fill="#fffaf0" />,
  chocolate: () => <rect x="-5" y="-3" width="10" height="6" rx="1.5" fill="#5a2d17" />,
  outro: (i, cor) => <circle r="5" fill={cor} />,
};
const QUANTOS = { granola: 11, banana: 5, morango: 4, kiwi: 4, uva: 5, coco: 9, pacoca: 11, amendoim: 8, confete: 10, po: 26, chocolate: 6, outro: 6 };

function lerCobertura(nome) {
  const n = normalizar(nome);
  if (/condensado|chantilly|marshmallow/.test(n)) return { calda: '#fff6dc' };
  if (/nutella|avela|calda de choc|cobertura/.test(n)) return { calda: '#8f4a1f' };
  if (/mel\b/.test(n)) return { calda: '#e79a1c' };
  const regras = [
    [/granola|cereal|sucrilhos|aveia/, 'granola'], [/banana/, 'banana'], [/morango/, 'morango'], [/kiwi/, 'kiwi'],
    [/uva/, 'uva'], [/coco/, 'coco'], [/pacoca|farofa/, 'pacoca'], [/amendoim|castanha/, 'amendoim'],
    [/confete|m&m|disquete|jujuba/, 'confete'], [/ninho|leite em po|tapioca/, 'po'], [/choc|oreo|bis|kit/, 'chocolate'],
  ];
  const forma = regras.find(([r]) => r.test(n))?.[1];
  if (forma) return { forma };
  const cor = `hsl(${[...n].reduce((s, c) => s + c.charCodeAt(0) * 7, 0) % 360} 65% 60%)`;
  return { forma: 'outro', cor };
}

// Sequência fixa: cada cobertura cai sempre no mesmo lugar, sem pular a cada desenho.
const acaso = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function Coberturas({ nomes, topo, base, meia }) {
  const lidas = nomes.map(lerCobertura);
  const caldas = lidas.filter((c) => c.calda);
  const soltas = lidas.filter((c) => c.forma);
  return (
    <>
      {caldas.map(({ calda }, i) => (
        <path key={i} className="cai" fill="none" stroke={calda} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
          transform={`translate(${i * 9} ${i * 5})`}
          d={`M${100 - meia * 0.62} ${base - 14} Q${100 - meia * 0.4} ${topo + 14} ${100 - meia * 0.22} ${base - 10} T${100 + meia * 0.08} ${base - 12} T${100 + meia * 0.42} ${base - 12} l4 16`} />
      ))}
      {soltas.map(({ forma, cor }, g) => (
        <g key={g} className="cai">
          {Array.from({ length: Math.ceil(QUANTOS[forma] / (soltas.length > 3 ? 1.5 : 1)) }, (_, i) => {
            const s = g * 50 + i + forma.length * 13;
            const u = ((i + 0.5 + acaso(s) * 0.6) / QUANTOS[forma]) * 1.7 - 0.85;
            const altura = Math.sqrt(Math.max(0, 1 - u * u));
            const v = 0.12 + acaso(s + 0.5) * 0.8;
            return (
              <g key={i} transform={`translate(${100 + u * meia} ${base - altura * (base - topo) * v}) rotate(${acaso(s + 9) * 120 - 60})`}>
                {FORMAS[forma](i, cor)}
              </g>
            );
          })}
        </g>
      ))}
    </>
  );
}

export function Copo({ coberturas = [], cheio = 1, className = '', style, titulo }) {
  const id = useId();
  const nivel = 82 + (1 - cheio) * 150;
  return (
    <svg viewBox="0 0 200 250" className={`copo ${className}`} style={style} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      <clipPath id={id}><path d="M34 80h132l-17 152a10 10 0 0 1-10 9H61a10 10 0 0 1-10-9z" /></clipPath>
      {cheio >= 1 && (
        <>
          <path d="M36 84C34 46 62 18 98 16c40-2 68 28 66 68z" fill="#6d1f6b" />
          <path d="M52 62c10-26 34-36 54-35M66 74c14-20 46-26 70-14" fill="none" stroke="#8f3a8b" strokeWidth="6" strokeLinecap="round" />
          <Coberturas nomes={coberturas} topo={18} base={82} meia={62} />
        </>
      )}
      <g clipPath={`url(#${id})`}>
        <rect x="30" y="78" width="140" height="170" fill="#fff" fillOpacity=".55" />
        <g className="nivel" style={{ transform: `translateY(${nivel}px)` }}>
          <rect x="30" width="140" height="180" fill="#4b1550" />
          <path d="M30 34q35-16 70 0t70 0v14q-35 16-70 0t-70 0z" fill="#6d1f6b" />
          <path d="M30 92q35-14 70 0t70 0v10q-35 14-70 0t-70 0z" fill="#6d1f6b" />
        </g>
        <path d="M46 84h12l12 160H58z" fill="#fff" fillOpacity=".22" />
      </g>
      <rect x="28" y="76" width="144" height="12" rx="6" fill="#fff" />
      <rect x="28" y="83" width="144" height="5" rx="2.5" fill="#35103b" fillOpacity=".14" />
    </svg>
  );
}

function Barca({ coberturas = [] }) {
  return (
    <svg viewBox="0 0 200 250" className="copo" aria-hidden="true">
      <path d="M26 140C40 92 76 84 100 84s60 8 74 56z" fill="#6d1f6b" />
      <path d="M58 122c14-20 40-24 62-20" fill="none" stroke="#8f3a8b" strokeWidth="6" strokeLinecap="round" />
      <Coberturas nomes={coberturas} topo={84} base={138} meia={68} />
      <path d="M6 132q94 20 188 0-8 58-52 64H58Q14 190 6 132z" fill="#fff" />
      <path d="M6 132q94 20 188 0l-2 10q-92 20-184 0z" fill="#35103b" fillOpacity=".12" />
    </svg>
  );
}
const Vitamina = () => (
  <svg viewBox="0 0 200 250" className="copo" aria-hidden="true">
    <path d="M112 90 134 8l24-4" fill="none" stroke="#d9303e" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M50 60h100l-12 172a10 10 0 0 1-10 9H72a10 10 0 0 1-10-9z" fill="#fff" fillOpacity=".7" />
    <path d="M52 88h96l-10 142a8 8 0 0 1-8 7H70a8 8 0 0 1-8-7z" fill="#a563a6" />
    <path d="M52 88q24-14 48 0t48 0v12q-24 12-48 0t-48 0z" fill="#d9b2dc" />
    <path d="M64 108h10l8 122H72z" fill="#fff" fillOpacity=".3" />
  </svg>
);
const Garrafa = () => (
  <svg viewBox="0 0 200 250" className="copo" aria-hidden="true">
    <rect x="82" y="12" width="36" height="22" rx="5" fill="#2f7fd6" />
    <path d="M86 36h28v18c0 14 22 18 22 44v128a14 14 0 0 1-14 14H78a14 14 0 0 1-14-14V98c0-26 22-30 22-44z" fill="#cfe9f7" />
    <path d="M64 124h72v56H64z" fill="#2f7fd6" />
    <path d="M64 146q18-12 36 0t36 0v12q-18 12-36 0t-36 0z" fill="#fff" fillOpacity=".8" />
  </svg>
);

const DESENHOS = { copo: Copo, barca: Barca, vitamina: Vitamina, garrafa: Garrafa };

export function Ilustracao({ tipo, ...resto }) {
  const Desenho = DESENHOS[tipo] ?? Copo;
  return <Desenho {...resto} />;
}

export function FotoProduto({ produto, coberturas }) {
  return produto.imagem
    ? <img src={`/api/imagens/${produto.imagem}`} alt="" loading="lazy" />
    : <Ilustracao tipo={produto.ilustracao} coberturas={coberturas} />;
}
