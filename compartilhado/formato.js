// Valores em dinheiro são sempre inteiros em centavos.
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const reais = (centavos) => moeda.format((centavos || 0) / 100).replace(/\u00a0/g, ' ');

export const normalizar = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

/** Devolve o telefone só com DDD + número (10 ou 11 dígitos) ou null se for inválido. */
export function limparTelefone(valor) {
  let digitos = String(valor ?? '').replace(/\D/g, '');
  if (digitos.length >= 12 && digitos.startsWith('55')) digitos = digitos.slice(2);
  if (digitos.startsWith('0')) digitos = digitos.slice(1);
  return /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(digitos) ? digitos : null;
}

/** Máscara usada enquanto a pessoa digita. */
export function mascararTelefone(valor) {
  let d = String(valor ?? '').replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  const corte = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`;
}

export const linkWhatsApp = (telefone, texto) =>
  `https://wa.me/55${telefone}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;

export const enderecoEmLinha = (e) =>
  e ? [`${e.rua}, ${e.numero}`, e.complemento, e.bairro].filter(Boolean).join(', ') : '';
