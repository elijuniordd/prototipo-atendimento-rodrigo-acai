import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { enderecoEmLinha, linkWhatsApp, reais } from '@/formato.js';
import { PAGAMENTOS, STATUS, encerrado, etapasDo, mensagemDoPedido } from '@/pedido.js';
import { api, post } from '../api.js';
import { IconeCheck, IconeWhats } from '../componentes/Icones.jsx';
import { Copo } from '../componentes/Ilustracao.jsx';
import { Carregando, Erro, Vazio } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';
import { copiar, horaDe, useAtualizacao } from '../util.js';

const RECADOS = {
  recebido: 'A loja vai confirmar em instantes.',
  aceito: 'Seu pedido entrou na fila de preparo.',
  preparo: 'Estamos montando seu açaí agora.',
  saiu: 'Está a caminho do seu endereço.',
  pronto: 'Pode vir buscar.',
  entregue: 'Bom apetite!',
};

export default function Pedido() {
  const { token } = useParams();
  const { cardapio: { loja }, avisar } = useApp();
  const [pedido, setPedido] = useState(null);
  const [erro, setErro] = useState('');
  const [sumiu, setSumiu] = useState(false);
  const buscar = async () => {
    try { setPedido(await api(`/pedidos/${token}`)); setErro(''); } catch (e) {
      if (e.status === 404) setSumiu(true); else setErro(e.message);
    }
  };
  useAtualizacao(buscar, 5000, !sumiu && !(pedido && encerrado(pedido)));

  if (sumiu) return <Vazio titulo="Pedido não encontrado"><p>Confira se o link está completo.</p><Link className="botao" to="/">Ver o cardápio</Link></Vazio>;
  if (!pedido) return erro ? <div className="pagina"><Erro>{erro}</Erro></div> : <Carregando />;

  const etapas = etapasDo(pedido.tipo);
  const atual = etapas.indexOf(pedido.status);
  const cancelado = pedido.status === 'cancelado';
  const horario = (s) => pedido.historico.findLast((h) => h.status === s)?.em;
  const link = window.location.origin + window.location.pathname;
  const coberturas = pedido.itens.flatMap((i) => i.grupos.flatMap((g) => g.opcoes.map((o) => o.nome))).slice(0, 5);

  const cancelar = async () => {
    if (!window.confirm('Cancelar este pedido?')) return;
    try { await post(`/pedidos/${token}/cancelar`); await buscar(); } catch (e) { await buscar(); setErro(e.message); }
  };

  return (
    <div className="acompanhar">
      <header className={cancelado ? 'situacao cancelada' : 'situacao'}>
        <div aria-live="polite">
          <p>Pedido nº {pedido.numero}</p>
          <h1>{STATUS[pedido.status].cliente}</h1>
          <p>{cancelado ? pedido.motivo ?? 'Fale com a loja se tiver alguma dúvida.' : RECADOS[pedido.status]}</p>
          {!cancelado && !encerrado(pedido) && atual < 3 && (
            <p>Previsão: {pedido.tipo === 'entrega' ? loja.tempoEntrega : loja.tempoRetirada}</p>
          )}
        </div>
        {!cancelado && <Copo cheio={[0.15, 0.4, 0.75, 1, 1][atual]} coberturas={coberturas} />}
      </header>

      <div className="pagina">
        <Erro>{erro}</Erro>
        {!cancelado && (
          <ol className="etapas">
            {etapas.map((s, i) => (
              <li key={s} className={i < atual || pedido.status === 'entregue' ? 'feita' : i === atual ? 'atual' : ''} aria-current={i === atual ? 'step' : undefined}>
                <i>{(i < atual || pedido.status === 'entregue') && <IconeCheck tamanho={16} />}</i>
                <span>{STATUS[s].cliente}</span>
                {i <= atual && horario(s) && <time dateTime={horario(s)}>{horaDe(horario(s))}</time>}
              </li>
            ))}
          </ol>
        )}

        {pedido.meu && loja.whatsapp && !encerrado(pedido) && (
          <a className={pedido.status === 'recebido' ? 'botao whats' : 'botao claro'} target="_blank" rel="noreferrer"
            href={pedido.status === 'recebido' ? linkWhatsApp(loja.whatsapp, mensagemDoPedido(pedido, loja, link)) : linkWhatsApp(loja.whatsapp, `Olá! Sobre o pedido nº ${pedido.numero}: `)}>
            <IconeWhats />{pedido.status === 'recebido' ? 'Enviar pedido no WhatsApp' : 'Falar com a loja'}
          </a>
        )}
        {pedido.meu && pedido.status === 'recebido' && loja.whatsapp && <p className="miudo">A loja já recebeu o pedido por aqui. Se o WhatsApp não abriu sozinho, use o botão.</p>}

        {pedido.meu && pedido.pagamento === 'pix' && loja.chavePix && !encerrado(pedido) && (
          <section className="caixa pix">
            <h2>Pague {reais(pedido.total)} no Pix</h2>
            <p>Chave: <strong>{loja.chavePix}</strong></p>
            <button type="button" className="botao claro" onClick={async () => avisar((await copiar(loja.chavePix)) ? 'Chave Pix copiada' : 'Não deu para copiar. Selecione a chave e copie.')}>Copiar chave Pix</button>
            <p className="miudo">Depois de pagar, mande o comprovante no WhatsApp da loja.</p>
          </section>
        )}

        <section className="resumo">
          <h2>Resumo</h2>
          <ul>
            {pedido.itens.map((i, n) => (
              <li key={n}>
                <div><span>{i.quantidade}x {i.nome} {i.tamanho}</span><span>{reais(i.total)}</span></div>
                {i.grupos.map((g) => <p key={g.nome}>{g.nome}: {g.opcoes.map((o) => o.nome).join(', ')}</p>)}
                {i.observacao && <p>Obs.: {i.observacao}</p>}
              </li>
            ))}
          </ul>
          <dl className="conta">
            {pedido.tipo === 'entrega' && <div><dt>Entrega</dt><dd>{pedido.taxa ? reais(pedido.taxa) : 'Grátis'}</dd></div>}
            {pedido.desconto > 0 && <div><dt>Desconto ({pedido.cupom})</dt><dd>- {reais(pedido.desconto)}</dd></div>}
            <div className="total"><dt>Total</dt><dd>{reais(pedido.total)}</dd></div>
          </dl>
          <p>Pagamento: {PAGAMENTOS[pedido.pagamento]}{pedido.trocoPara ? `, troco para ${reais(pedido.trocoPara)}` : ''}</p>
          {pedido.endereco && <p>Entregar em: {enderecoEmLinha(pedido.endereco)}</p>}
          {pedido.tipo === 'retirada' && <p>Retirada na loja{loja.endereco && `: ${loja.endereco}`}</p>}
        </section>
        {pedido.meu && pedido.status === 'recebido' && <button type="button" className="texto perigo" onClick={cancelar}>Cancelar pedido</button>}
      </div>
    </div>
  );
}
