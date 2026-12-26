/**
 * A folha do produto é endereçada por `?produto=id` (e `&editar=chave` para um item do carrinho),
 * de modo que o botão voltar do aparelho a fecha.
 */
export function abrirProduto(produtoId: number, chave?: string) {
  const busca = new URLSearchParams({ produto: String(produtoId) });
  if (chave) busca.set("editar", chave);
  window.history.pushState({ folha: true }, "", `?${busca}`);
}

export function fecharProduto() {
  if ((window.history.state as { folha?: boolean } | null)?.folha) window.history.back();
  else window.history.replaceState(null, "", window.location.pathname);
}
