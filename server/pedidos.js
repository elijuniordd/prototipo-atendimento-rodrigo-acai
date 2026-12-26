import { etapasDo } from '../compartilhado/pedido.js';

export const lerPedido = (l) => l && ({
  numero: l.numero, token: l.token, clienteId: l.cliente_id, nome: l.nome, telefone: l.telefone, tipo: l.tipo,
  endereco: l.endereco ? JSON.parse(l.endereco) : null, itens: JSON.parse(l.itens),
  subtotal: l.subtotal, taxa: l.taxa, desconto: l.desconto, cupom: l.cupom, total: l.total,
  pagamento: l.pagamento, trocoPara: l.troco_para, observacao: l.observacao,
  status: l.status, historico: JSON.parse(l.historico), motivo: l.motivo, dia: l.dia, criadoEm: l.criado_em,
});

/** Muda o status só se o pedido ainda estiver no status esperado. Devolve false se outra tela mudou antes. */
export async function mudarStatus(banco, pedido, status, motivo = null) {
  const valido = status === 'cancelado' || etapasDo(pedido.tipo).includes(status);
  if (!valido) return false;
  const historico = [...pedido.historico, { status, em: new Date().toISOString() }];
  const r = await banco.executar(
    'UPDATE pedidos SET status = ?, historico = ?, motivo = ? WHERE numero = ? AND status = ?',
    [status, JSON.stringify(historico), motivo, pedido.numero, pedido.status],
  );
  return r.rowsAffected === 1;
}
