export class ErroNegocio extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly campos?: Record<string, string>,
  ) {
    super(mensagem);
    this.name = "ErroNegocio";
  }
}

export const invalido = (codigo: string, mensagem: string, campos?: Record<string, string>) =>
  new ErroNegocio(422, codigo, mensagem, campos);
export const naoEncontrado = (mensagem = "Não encontrado.") => new ErroNegocio(404, "nao_encontrado", mensagem);
export const conflito = (codigo: string, mensagem: string, campos?: Record<string, string>) =>
  new ErroNegocio(409, codigo, mensagem, campos);
export const naoAutorizado = (mensagem = "Entre para continuar.") =>
  new ErroNegocio(401, "nao_autorizado", mensagem);
