import { useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { enderecoEmLinha, linkWhatsApp, mascararTelefone, reais } from '@/formato.js';
import { PAGAMENTOS, STATUS, encerrado, etapasDo, mensagemDeStatus, proximoStatus } from '@/pedido.js';
import { post } from '../api.js';
import { IconeWhats } from '../componentes/Icones.jsx';
import { horaDe } from '../util.js';

const minutosDesde = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso)) / 60_000));

export default function CartaoPedido({ pedido: p, loja, atualizar, avisar }) {
  const [enviando, setEnviando] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);
  const proximo = proximoStatus(p);

  const mudar = async (status) => {
    let motivo;
    if (status === 'cancelado') {
      motivo = window.prompt(`Cancelar o pedido nº ${p.numero}? Escreva o motivo, o cliente vai ver.`, '');
      if (motivo === null) return;
    }
    setEnviando(true);
    try {
      await post(`/painel/pedidos/${p.numero}/status`, { de: p.status, status, motivo });
      avisar(`Pedido nº ${p.numero}: ${STATUS[status].nome}`);
    } catch (e) { avisar(e.message); }
    await atualizar();
    setEnviando(false);
  };
  const imprimir = () => {
    flushSync(() => setImprimindo(true));
    window.print();
    setImprimindo(false);
  };

  return (
    <article className={`cartao ${p.status}`}>
      <header>
        <h3>nº {p.numero} <span>{p.nome}</span></h3>
        <time dateTime={p.criadoEm}>{horaDe(p.criadoEm)}{!encerrado(p) && `, há ${minutosDesde(p.criadoEm)} min`}</time>
      </header>
      <Itens pedido={p} />
      {p.observacao && <p className="destaque-obs">{p.observacao}</p>}
      <p><strong>{p.tipo === 'entrega' ? 'Entrega' : 'Retirada na loja'}</strong>{p.endereco && `: ${enderecoEmLinha(p.endereco)}`}{p.endereco?.referencia && ` (${p.endereco.referencia})`}</p>
      <p><strong>{reais(p.total)}</strong>, {PAGAMENTOS[p.pagamento]}{p.trocoPara ? `, troco para ${reais(p.trocoPara)} (levar ${reais(p.trocoPara - p.total)})` : ''}</p>
      {p.motivo && <p>Motivo: {p.motivo}</p>}

      {proximo && <button type="button" className="botao" disabled={enviando} onClick={() => mudar(proximo)}>{STATUS[proximo].acao}</button>}
      <div className="cartao-acoes">
        {p.telefone && (
          <a className="texto" href={linkWhatsApp(p.telefone, mensagemDeStatus(p, loja, `${window.location.origin}/pedido/${p.token}`))} target="_blank" rel="noreferrer">
            <IconeWhats tamanho={16} />Avisar cliente
          </a>
        )}
        <button type="button" className="texto" onClick={imprimir}>Imprimir</button>
        <label className="so-leitor" htmlFor={`st${p.numero}`}>Mudar status do pedido {p.numero}</label>
        <select id={`st${p.numero}`} value={p.status} disabled={enviando} onChange={(e) => mudar(e.target.value)}>
          {[...etapasDo(p.tipo), 'cancelado'].map((s) => <option key={s} value={s}>{STATUS[s].nome}</option>)}
        </select>
      </div>
      {imprimindo && createPortal(<Impressao pedido={p} loja={loja} />, document.body)}
    </article>
  );
}

function Itens({ pedido }) {
  return (
    <ul className="cartao-itens">
      {pedido.itens.map((i, n) => (
        <li key={n}>
          <strong>{i.quantidade}x {i.nome} {i.tamanho}</strong>
          {i.grupos.map((g) => <p key={g.nome}>{g.nome}: {g.opcoes.map((o) => o.nome).join(', ')}</p>)}
          {i.observacao && <p className="destaque-obs">{i.observacao}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Via para impressora térmica de 58 ou 80 mm. */
function Impressao({ pedido: p, loja }) {
  return (
    <div className="impressao">
      <h1>{loja.nome}</h1>
      <h2>Pedido nº {p.numero}</h2>
      <p>{new Date(p.criadoEm).toLocaleString('pt-BR')}</p>
      <hr />
      <p>{p.nome}<br />{p.telefone && mascararTelefone(p.telefone)}</p>
      <h2>{p.tipo === 'entrega' ? 'ENTREGA' : 'RETIRADA'}</h2>
      {p.endereco && <p>{enderecoEmLinha(p.endereco)}{p.endereco.referencia && <><br />Ref.: {p.endereco.referencia}</>}</p>}
      <hr />
      <Itens pedido={p} />
      {p.observacao && <p>Obs.: {p.observacao}</p>}
      <hr />
      <p>Subtotal: {reais(p.subtotal)}
        {p.tipo === 'entrega' && <><br />Entrega: {reais(p.taxa)}</>}
        {p.desconto > 0 && <><br />Desconto: -{reais(p.desconto)}</>}</p>
      <h2>Total: {reais(p.total)}</h2>
      <p>{PAGAMENTOS[p.pagamento]}{p.trocoPara ? `, troco para ${reais(p.trocoPara)}` : ''}</p>
    </div>
  );
}
