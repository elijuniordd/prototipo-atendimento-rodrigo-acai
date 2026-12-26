import { useCallback, useEffect, useState } from 'react';
import { reais } from '@/formato.js';
import { api } from '../api.js';
import { Campo, Erro } from '../componentes/Pecas.jsx';
import CartaoPedido from './CartaoPedido.jsx';

export default function Vendas({ hoje, loja, avisar }) {
  const [dia, setDia] = useState(hoje);
  const [pedidos, setPedidos] = useState(null);
  const [erro, setErro] = useState('');
  const buscar = useCallback(async () => {
    try { setPedidos((await api(`/painel/pedidos?dia=${dia}`)).pedidos); setErro(''); } catch (e) { setErro(e.message); }
  }, [dia]);
  useEffect(() => { buscar(); }, [buscar]);

  const validos = (pedidos ?? []).filter((p) => p.status !== 'cancelado');
  const total = validos.reduce((s, p) => s + p.total, 0);
  const itens = {};
  for (const p of validos) for (const i of p.itens) { const n = [i.nome, i.tamanho].filter(Boolean).join(' '); itens[n] = (itens[n] ?? 0) + i.quantidade; }
  const maisPedidos = Object.entries(itens).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <>
      <h1>Vendas do dia</h1>
      <Campo rotulo="Dia" type="date" value={dia} max={hoje} onChange={(e) => e.target.value && setDia(e.target.value)} />
      <Erro>{erro}</Erro>
      {pedidos && (
        <>
          <dl className="numeros">
            <div><dt>Vendido</dt><dd>{reais(total)}</dd></div>
            <div><dt>Pedidos</dt><dd>{validos.length}</dd></div>
            <div><dt>Valor médio</dt><dd>{reais(validos.length ? Math.round(total / validos.length) : 0)}</dd></div>
            <div><dt>Cancelados</dt><dd>{pedidos.length - validos.length}</dd></div>
          </dl>
          {maisPedidos.length > 0 && <><h2>Mais pedidos</h2><ol className="mais-pedidos">{maisPedidos.map(([n, q]) => <li key={n}>{n} <b>{q}</b></li>)}</ol></>}
          <h2>Pedidos</h2>
          <div className="grade">{pedidos.map((p) => <CartaoPedido key={p.numero} pedido={p} loja={loja} atualizar={buscar} avisar={avisar} />)}</div>
          {!pedidos.length && <p className="nada">Nenhum pedido nesse dia.</p>}
        </>
      )}
    </>
  );
}
