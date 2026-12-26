export class ErroApi extends Error {
  constructor(mensagem, status, corpo) { super(mensagem); this.status = status; this.corpo = corpo; }
}

export async function api(caminho, { metodo = 'GET', corpo } = {}) {
  let resposta;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi('Sem conexão. Confira sua internet e tente de novo.', 0);
  }
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) throw new ErroApi(dados?.erro ?? 'Algo deu errado. Tente de novo.', resposta.status, dados);
  return dados;
}
export const post = (caminho, corpo = {}) => api(caminho, { metodo: 'POST', corpo });
export const put = (caminho, corpo = {}) => api(caminho, { metodo: 'PUT', corpo });
export const excluir = (caminho) => api(caminho, { metodo: 'DELETE' });
