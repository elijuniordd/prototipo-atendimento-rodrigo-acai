import { normalizar } from './formato.js';

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const horarioDoDia = (h) => (!h.aberto ? 'Fechado' : h.abre === h.fecha ? '24 horas' : `${h.abre} às ${h.fecha}`);

const minutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

/** Dia (AAAA-MM-DD), dia da semana e minutos do dia no fuso da loja. */
export function agoraNaLoja(fuso, data = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: fuso, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(data).map((p) => [p.type, p.value]),
  );
  const dia = `${partes.year}-${partes.month}-${partes.day}`;
  return {
    dia,
    semana: new Date(`${dia}T12:00:00Z`).getUTCDay(),
    minutos: Number(partes.hour) * 60 + Number(partes.minute),
  };
}

/** Diz se a loja está aberta agora. Horário que passa da meia-noite (18:00 às 01:00) é aceito. */
export function situacaoDaLoja(loja, data = new Date()) {
  const { semana, minutos: agora } = agoraNaLoja(loja.fuso, data);
  const hoje = loja.horarios[semana];
  const ontem = loja.horarios[(semana + 6) % 7];
  let fechaAs = null;

  if (ontem.aberto && minutos(ontem.fecha) <= minutos(ontem.abre) && agora < minutos(ontem.fecha)) {
    fechaAs = ontem.fecha;
  } else if (hoje.aberto && agora >= minutos(hoje.abre)) {
    const viraNoite = minutos(hoje.fecha) <= minutos(hoje.abre);
    if (viraNoite || agora < minutos(hoje.fecha)) fechaAs = hoje.abre === hoje.fecha ? '24h' : hoje.fecha;
  }

  if (loja.pausada) return { aberta: false, texto: 'Pedidos pausados no momento' };
  if (fechaAs) return { aberta: true, texto: fechaAs === '24h' ? 'Aberto 24 horas' : `Aberto até ${fechaAs}` };

  for (let i = 0; i <= 7; i++) {
    const d = loja.horarios[(semana + i) % 7];
    if (!d.aberto || (i === 0 && agora >= minutos(d.abre))) continue;
    const quando = i === 0 ? 'hoje' : i === 1 ? 'amanhã' : DIAS[(semana + i) % 7].toLowerCase();
    return { aberta: false, texto: `Fechado. Abre ${quando} às ${d.abre}` };
  }
  return { aberta: false, texto: 'Fechado' };
}

/** Taxa de entrega do bairro em centavos, ou null se a loja não entrega lá. */
export function taxaDoBairro(loja, bairro) {
  const achado = loja.bairros.find((b) => normalizar(b.nome) === normalizar(bairro));
  if (achado) return achado.taxa;
  return loja.atendeOutrosBairros ? loja.taxaPadrao : null;
}
