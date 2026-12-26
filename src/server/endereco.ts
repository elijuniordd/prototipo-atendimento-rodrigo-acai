/** Endereço público do site: SITE_URL ou, na falta, o que veio nos cabeçalhos da requisição. */
export function enderecoPublico(cabecalhos: Headers, protocoloPadrao = "http"): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const host = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host") ?? "localhost:3000";
  const protocolo = cabecalhos.get("x-forwarded-proto")?.split(",")[0] ?? protocoloPadrao;
  const endereco = `${protocolo}://${host}`;
  return URL.canParse(endereco) ? endereco : "http://localhost:3000";
}
