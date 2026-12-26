import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { reais } from '@/formato.js';
import { STATUS, encerrado } from '@/pedido.js';
import { api } from '../api.js';
import { Carregando, Erro } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';
import { dataDe, horaDe, useAtualizacao } from '../util.js';

export default function Pedidos() {
  const { cliente, sacola, avisar } = useApp();
  const [pedidos, setPedidos] = useState(null);
  const [erro, setErro] = useState('');
  const ir = useNavigate();
  useAtualizacao(async () => {
    try { setPedidos(await api('/pedidos')); setErro(''); } catch (e) { setErro(e.message); }
  }, 15_000, !!cliente);

  if (cliente === undefined) return <Carregando />;
  if (!cliente) {
    return (
      <div className="vazio"><h1>Seus pedidos</h1><p>Entre com seu telefone para ver o andamento e repetir pedidos.</p>
        <Link className="botao" to="/entrar?volta=/pedidos">Entrar com telefone</Link></div>
    );
  }
  if (!pedidos) return erro ? <div className="pagina"><Erro>{erro}</Erro></div> : <Carregando />;
  if (!pedidos.length) {
    return <div className="vazio"><h1>Nenhum pedido ainda</h1><p>Quando você pedir, o andamento aparece aqui.</p><Link className="botao" to="/">Ver o cardápio</Link></div>;
  }
  const repetir = (p) => {
    sacola.somar(p.itens.map((i) => ({ ...i.origem, quantidade: i.quantidade, observacao: i.observacao })));
    avisar('Itens colocados na sacola');
    ir('/sacola');
  };
  return (
    <div className="pagina">
      <h1>Seus pedidos</h1>
      <Erro>{erro}</Erro>
      <ul className="itens">
        {pedidos.map((p) => (
          <li key={p.numero} className={encerrado(p) ? '' : 'andando'}>
            <div className="item-topo"><h2>{STATUS[p.status].cliente}</h2><strong>{reais(p.total)}</strong></div>
            <p>Pedido nº {p.numero}, {dataDe(p.criadoEm)} às {horaDe(p.criadoEm)}</p>
            <p>{p.itens.map((i) => `${i.quantidade}x ${i.nome}${i.tamanho ? ` ${i.tamanho}` : ''}`).join(', ')}</p>
            <div className="item-acoes">
              <Link className="texto" to={`/pedido/${p.token}`}>{encerrado(p) ? 'Ver detalhes' : 'Acompanhar'}</Link>
              <button type="button" className="texto" onClick={() => repetir(p)}>Pedir de novo</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
