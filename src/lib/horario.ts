import type { Horarios } from "./tipos";

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function minutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

export function fusoValido(fuso: string): boolean {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

function partes(data: Date, fuso: string) {
  const lista = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(data);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(lista.find((p) => p.type === tipo)?.value);
  return { ano: valor("year"), mes: valor("month"), dia: valor("day"), hora: valor("hour"), minuto: valor("minute") };
}

/** Data local da loja no formato "AAAA-MM-DD". */
export function diaLocal(data: Date, fuso: string): string {
  const p = partes(data, fuso);
  return `${p.ano}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}

export function somarDias(dia: string, quantidade: number): string {
  const data = new Date(`${dia}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + quantidade);
  return data.toISOString().slice(0, 10);
}

function diaDaSemana(dia: string): number {
  return new Date(`${dia}T12:00:00Z`).getUTCDay();
}

/** Converte data e minuto locais da loja no instante correspondente. */
export function instanteLocal(dia: string, minutoDoDia: number, fuso: string): Date {
  const alvo = Date.parse(`${dia}T00:00:00Z`) + minutoDoDia * 60_000;
  let instante = alvo;
  for (let i = 0; i < 2; i++) {
    const p = partes(new Date(instante), fuso);
    const visto = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto);
    instante += alvo - visto;
  }
  return new Date(instante);
}

export function estaNoHorario(horarios: Horarios, fuso: string, agora: Date): boolean {
  const hoje = diaLocal(agora, fuso);
  const p = partes(agora, fuso);
  const minuto = p.hora * 60 + p.minuto;
  const semana = diaDaSemana(hoje);

  const abertoHoje = (horarios[semana] ?? []).some(({ abre, fecha }) => {
    const [a, f] = [minutos(abre), minutos(fecha)];
    return f > a ? minuto >= a && minuto < f : minuto >= a;
  });
  const passouDaMeiaNoite = (horarios[(semana + 6) % 7] ?? []).some(
    ({ abre, fecha }) => minutos(fecha) < minutos(abre) && minuto < minutos(fecha),
  );
  return abertoHoje || passouDaMeiaNoite;
}

export function proximaAbertura(
  horarios: Horarios,
  fuso: string,
  agora: Date,
): { instante: Date; texto: string } | null {
  const hoje = diaLocal(agora, fuso);
  for (let i = 0; i <= 7; i++) {
    const dia = somarDias(hoje, i);
    const semana = diaDaSemana(dia);
    const proximos = [...(horarios[semana] ?? [])]
      .sort((a, b) => minutos(a.abre) - minutos(b.abre))
      .map((intervalo) => ({ ...intervalo, instante: instanteLocal(dia, minutos(intervalo.abre), fuso) }))
      .filter((intervalo) => intervalo.instante > agora);
    const primeiro = proximos[0];
    if (primeiro) {
      const quando = i === 0 ? "hoje" : i === 1 ? "amanhã" : DIAS[semana];
      return { instante: primeiro.instante, texto: `${quando} às ${primeiro.abre}` };
    }
  }
  return null;
}
