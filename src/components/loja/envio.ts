/** Passa da tela de finalizar para a do pedido o link do WhatsApp a abrir uma única vez. */
const chave = (token: string) => `rodrigo-acai:enviar:${token}`;
let naMemoria: { token: string; url: string } | null = null;

export function guardarEnvio(token: string, url: string) {
  naMemoria = { token, url };
  try {
    sessionStorage.setItem(chave(token), url);
  } catch {}
}

export function retirarEnvio(token: string): string | null {
  let url = naMemoria?.token === token ? naMemoria.url : null;
  naMemoria = null;
  try {
    url ??= sessionStorage.getItem(chave(token));
    sessionStorage.removeItem(chave(token));
  } catch {}
  return url?.startsWith("https://wa.me/") ? url : null;
}
