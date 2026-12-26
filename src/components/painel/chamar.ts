import { api, ErroApi, type OpcoesApi } from "@/lib/api";

/** Como `api`, mas leva à tela de entrada quando a sessão do painel caiu. */
export async function chamar<T>(url: string, opcoes?: OpcoesApi): Promise<T> {
  try {
    return await api<T>(url, opcoes);
  } catch (erro) {
    // Recarrega a página inteira de propósito: a sessão mudou.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (erro instanceof ErroApi && erro.status === 401) window.location.assign("/painel/entrar");
    throw erro;
  }
}

export const mensagemDe = (erro: unknown): string =>
  erro instanceof ErroApi ? erro.mensagem : "Algo deu errado. Tente de novo.";

export const camposDe = (erro: unknown): Record<string, string> =>
  erro instanceof ErroApi ? (erro.campos ?? {}) : {};
