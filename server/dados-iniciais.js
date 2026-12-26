// Cardápio de partida. Serve só para o primeiro início: depois tudo é editado pelo painel.
import { limparTelefone, normalizar } from '../compartilhado/formato.js';

export const lojaInicial = (whatsapp) => ({
  nome: 'Rodrigo Açaí',
  descricao: 'Açaí batido na hora, montado do seu jeito.',
  whatsapp: limparTelefone(whatsapp) ?? '',
  endereco: '',
  fuso: 'America/Sao_Paulo',
  pausada: false,
  horarios: Array.from({ length: 7 }, () => ({ aberto: true, abre: '13:00', fecha: '22:00' })),
  entrega: true,
  retirada: true,
  tempoEntrega: '30 a 45 min',
  tempoRetirada: '15 a 20 min',
  pedidoMinimo: 0,
  freteGratisAcima: 0,
  taxaPadrao: 400,
  atendeOutrosBairros: true,
  bairros: [],
  pagamentos: ['pix', 'dinheiro', 'credito', 'debito'],
  chavePix: '',
});

const opcoes = (prefixo, lista) => lista.map(([nome, preco]) => ({
  id: `${prefixo}-${normalizar(nome).replace(/ /g, '-')}`, nome, preco, ativo: true,
}));

export const catalogoInicial = () => [
  { tipo: 'categoria', id: 'acai', ordem: 1, nome: 'Açaí' },
  { tipo: 'categoria', id: 'bebidas', ordem: 2, nome: 'Bebidas' },

  {
    tipo: 'grupo', id: 'complementos', ordem: 1, nome: 'Complementos',
    min: 0, max: 0, porTamanho: true,
    opcoes: opcoes('c', [
      ['Granola', 0], ['Banana', 0], ['Leite em pó', 0], ['Leite condensado', 0],
      ['Paçoca', 0], ['Amendoim', 0], ['Coco ralado', 0], ['Confete', 0],
    ]),
  },
  {
    tipo: 'grupo', id: 'adicionais', ordem: 2, nome: 'Adicionais',
    min: 0, max: 0, porTamanho: false,
    opcoes: opcoes('a', [
      ['Nutella', 500], ['Morango', 400], ['Leite Ninho', 300], ['Leite condensado', 300],
      ['Paçoca', 300], ['Granola', 200], ['Banana', 200],
    ]),
  },

  {
    tipo: 'produto', id: 'acai-no-copo', ordem: 1, categoriaId: 'acai', nome: 'Açaí no copo',
    descricao: 'Escolha o tamanho e monte com os seus complementos.',
    preco: 0, ativo: true, destaque: true, ilustracao: 'copo', imagem: null,
    tamanhos: [
      { id: '300', nome: '300 ml', preco: 1400, inclusos: 2 },
      { id: '500', nome: '500 ml', preco: 1800, inclusos: 3 },
      { id: '700', nome: '700 ml', preco: 2400, inclusos: 4 },
    ],
    grupos: ['complementos', 'adicionais'],
  },
  {
    tipo: 'produto', id: 'barca', ordem: 2, categoriaId: 'acai', nome: 'Barca de açaí',
    descricao: 'Para dividir. Vai com até 5 complementos.',
    preco: 0, ativo: true, destaque: false, ilustracao: 'barca', imagem: null,
    tamanhos: [{ id: 'barca', nome: 'Barca', preco: 3800, inclusos: 5 }],
    grupos: ['complementos', 'adicionais'],
  },
  {
    tipo: 'produto', id: 'vitamina', ordem: 1, categoriaId: 'bebidas', nome: 'Vitamina de açaí',
    descricao: 'Açaí batido com leite, bem gelado.',
    preco: 1500, ativo: true, destaque: false, ilustracao: 'vitamina', imagem: null, tamanhos: [], grupos: [],
  },
  {
    tipo: 'produto', id: 'agua', ordem: 2, categoriaId: 'bebidas', nome: 'Água mineral',
    descricao: 'Garrafa, com ou sem gás. Diga qual na observação.',
    preco: 400, ativo: true, destaque: false, ilustracao: 'garrafa', imagem: null, tamanhos: [], grupos: [],
  },
];
