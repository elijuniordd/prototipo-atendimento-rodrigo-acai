import type { RespostaErro } from "./tipos";

export class ErroApi extends Error {
  constructor(
    readonly codigo: string,
    readonly mensagem: string,
    readonly status: number,
    readonly campos?: Record<string, string>,
  ) {
    super(mensagem);
    this.name = "ErroApi";
  }
}

export interface OpcoesApi {
  metodo?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Objeto enviado como JSON, ou FormData (envio de imagem). */
  corpo?: unknown;
  sinal?: AbortSignal;
}

/** fetch tipado para o navegador. Falhas viram `ErroApi` (status 0 sem conexão). */
export async function api<T>(url: string, opcoes: OpcoesApi = {}): Promise<T> {
  const { corpo, sinal, metodo = corpo === undefined ? "GET" : "POST" } = opcoes;
  const formulario = typeof FormData !== "undefined" && corpo instanceof FormData;
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: metodo,
      signal: sinal,
      cache: "no-store",
      credentials: "same-origin",
      headers: corpo === undefined || formulario ? undefined : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : formulario ? (corpo as FormData) : JSON.stringify(corpo),
    });
  } catch (erro) {
    if (sinal?.aborted) throw erro;
    throw new ErroApi("sem_conexao", "Sem conexão. Confira a internet e tente de novo.", 0);
  }

  const dados: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = (dados as RespostaErro | null)?.erro;
    throw new ErroApi(
      erro?.codigo ?? "erro_interno",
      erro?.mensagem ?? "Algo deu errado. Tente de novo.",
      resposta.status,
      erro?.campos,
    );
  }
  return dados as T;
}
