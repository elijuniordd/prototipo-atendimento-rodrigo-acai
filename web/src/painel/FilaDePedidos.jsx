import { useState } from 'react';
import { encerrado } from '@/pedido.js';
import { put } from '../api.js';
import { Interruptor } from '../componentes/Pecas.jsx';
import CartaoPedido from './CartaoPedido.jsx';

const COLUNAS = [
  { id: 'novos', nome: 'Novos', status: ['recebido'], vazio: 'Pedido novo aparece aqui, com aviso sonoro.' },
  { id: 'preparo', nome: 'Na cozinha', status: ['aceito', 'preparo'], vazio: 'Nada em preparo.' },
  { id: 'saida', nome: 'Saindo', status: ['saiu', 'pronto'], vazio: 'Nada para entregar ou retirar.' },
  { id: 'fim', nome: 'Encerrados hoje', status: ['entregue', 'cancelado'], vazio: 'Nenhum pedido encerrado hoje.' },
];

export default function FilaDePedidos({ fila, loja, atualizar, avisar }) {
  const [aba, setAba] = useState('novos');
  const pausar = async (aceitando) => {
    try { await put('/painel/pausa', { pausada: !aceitando }); avisar(aceitando ? 'Pedidos liberados' : 'Pedidos pausados'); } catch (e) { avisar(e.message); }
    await atualizar();
  };
  const colunas = COLUNAS.map((c) => {
    const pedidos = fila.pedidos.filter((p) => c.status.includes(p.status));
    return { ...c, pedidos: c.id === 'fim' ? pedidos.filter((p) => encerrado(p)).reverse() : pedidos };
  });
  return (
    <>
      <Interruptor ligado={!fila.pausada} aoMudar={pausar}>{fila.pausada ? 'Pedidos pausados' : 'Aceitando pedidos no horário de funcionamento'}</Interruptor>
      <div className="abas" role="group" aria-label="Filtrar pedidos">
        {colunas.map((c) => (
          <button type="button" key={c.id} aria-pressed={aba === c.id} onClick={() => setAba(c.id)}>{c.nome} <b>{c.pedidos.length}</b></button>
        ))}
      </div>
      <div className="quadro">
        {colunas.map((c) => (
          <section key={c.id} className={aba === c.id ? 'coluna visivel' : 'coluna'}>
            <h2>{c.nome} <span>{c.pedidos.length}</span></h2>
            {c.pedidos.map((p) => <CartaoPedido key={p.numero} pedido={p} loja={loja} atualizar={atualizar} avisar={avisar} />)}
            {!c.pedidos.length && <p className="nada">{c.vazio}</p>}
          </section>
        ))}
      </div>
    </>
  );
}
