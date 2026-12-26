/** BR Code estático do Pix ("copia e cola"), no padrão EMV do Banco Central. */

export const TAMANHO_MAXIMO_CHAVE = 77;

export function crc16(texto: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(texto)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function campo(id: string, valor: string): string {
  if (valor.length > 99) throw new Error(`Campo ${id} do Pix longo demais.`);
  return `${id}${String(valor.length).padStart(2, "0")}${valor}`;
}

function limpar(texto: string, maximo: number): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 $%*+\-./:]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maximo)
    .trim();
}

export function gerarPix(dados: {
  chave: string;
  nome: string;
  cidade: string;
  /** Em centavos; sem valor, quem paga digita. */
  valor?: number;
  txid?: string;
}): string {
  const chave = dados.chave.trim();
  if (!chave || chave.length > TAMANHO_MAXIMO_CHAVE) throw new Error("Chave Pix inválida.");
  const txid = (dados.txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const corpo =
    campo("00", "01") +
    campo("26", campo("00", "br.gov.bcb.pix") + campo("01", chave)) +
    campo("52", "0000") +
    campo("53", "986") +
    (dados.valor ? campo("54", (dados.valor / 100).toFixed(2)) : "") +
    campo("58", "BR") +
    campo("59", limpar(dados.nome, 25) || "LOJA") +
    campo("60", limpar(dados.cidade, 15) || "BRASIL") +
    campo("62", campo("05", txid)) +
    "6304";
  return corpo + crc16(corpo);
}
