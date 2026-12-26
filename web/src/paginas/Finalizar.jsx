import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { enderecoEmLinha, linkWhatsApp, reais } from '@/formato.js';
import { PAGAMENTOS, mensagemDoPedido } from '@/pedido.js';
import { post, put } from '../api.js';
import { Campo, CampoDinheiro, CamposEndereco, Carregando, Erro, Topo } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';

const novaChave = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

export default function Finalizar() {
  const { cliente, sacola } = useApp();
  // Depois do envio a sacola fica vazia: segura a tela até a página do pedido abrir.
  const [enviado, setEnviado] = useState(false);
  if (cliente === undefined || enviado) return <Carregando />;
  if (!sacola.linhas.length) return <Navigate to="/sacola" replace />;
  if (!cliente) return <Navigate to="/entrar?volta=/finalizar" replace />;
  return <Formulario aoEnviar={() => setEnviado(true)} />;
}

function Formulario({ aoEnviar }) {
  const { cardapio: { loja, situacao }, cliente, setCliente, sacola, recarregar } = useApp();
  const ir = useNavigate();
  const [tipo, setTipo] = useState(loja.entrega && (cliente.enderecos.length || !loja.retirada) ? 'entrega' : 'retirada');
  const [enderecoId, setEnderecoId] = useState(cliente.enderecos[0]?.id ?? 'novo');
  const [novo, setNovo] = useState({});
  const [pagamento, setPagamento] = useState('');
  const [trocoPara, setTrocoPara] = useState(null);
  const [observacao, setObservacao] = useState('');
  const [codigo, setCodigo] = useState('');
  const [cupom, setCupom] = useState('');
  const [erroCupom, setErroCupom] = useState('');
  const [conta, setConta] = useState(null);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const chave = useRef(null);

  const endereco = cliente.enderecos.find((e) => e.id === enderecoId);
  const faltaEndereco = tipo === 'entrega' && !endereco;
  const itens = sacola.linhas.map(({ uid: _uid, ...l }) => l);
  const dados = { itens, tipo, endereco: tipo === 'entrega' ? endereco : null, cupom: cupom || null };
  const assinatura = JSON.stringify(dados);

  useEffect(() => {
    let vivo = true;
    setConta(null);
    if (faltaEndereco) return undefined;
    post('/pedidos/calcular', JSON.parse(assinatura)).then((c) => { if (vivo) { setConta(c); setErro(''); } }).catch((e) => {
      if (!vivo) return;
      if (cupom && /cupom/i.test(e.message)) { setErroCupom(e.message); setCupom(''); } else setErro(e.message);
    });
    return () => { vivo = false; };
  }, [assinatura, faltaEndereco, cupom]);

  // Um pedido diferente do anterior ganha chave nova; repetir o mesmo envio não cria pedido em dobro.
  useEffect(() => { chave.current = null; }, [assinatura, pagamento, trocoPara, observacao]);

  const salvarEndereco = async (e) => {
    e.preventDefault();
    setErro('');
    try {
      const c = await put('/cliente', { nome: cliente.nome, enderecos: [novo, ...cliente.enderecos] });
      setCliente(c);
      setEnderecoId(c.enderecos[0].id);
      setNovo({});
    } catch (falha) { setErro(falha.message); }
  };

  const abaixoDoMinimo = tipo === 'entrega' && sacola.subtotal < loja.pedidoMinimo;

  const enviar = async () => {
    if (!pagamento) { setErro('Escolha a forma de pagamento.'); return; }
    setErro('');
    setEnviando(true);
    chave.current ??= novaChave();
    // A janela é aberta já no toque, senão o navegador bloqueia o WhatsApp como pop-up.
    const janela = loja.whatsapp ? window.open('', '_blank') : null;
    try {
      const pedido = await post('/pedidos', {
        ...dados, pagamento, trocoPara: pagamento === 'dinheiro' ? trocoPara : null, observacao,
        totalVisto: conta.total, chave: chave.current,
      });
      const pagina = `/pedido/${pedido.token}`;
      aoEnviar();
      sacola.esvaziar();
      ir(pagina, { replace: true });
      if (loja.whatsapp) {
        const destino = linkWhatsApp(loja.whatsapp, mensagemDoPedido(pedido, loja, window.location.origin + pagina));
        if (janela) { janela.opener = null; janela.location.href = destino; } else setTimeout(() => { window.location.href = destino; }, 300);
      }
    } catch (falha) {
      janela?.close();
      setErro(falha.message);
      setEnviando(false);
      if (falha.corpo?.mudou || falha.status === 400) {
        recarregar();
        if (falha.corpo?.mudou) post('/pedidos/calcular', dados).then(setConta).catch(() => {});
      }
      if (falha.status === 401) setCliente(null);
    }
  };

  return (
    <div className="pagina finalizar">
      <Topo titulo="Finalizar pedido" voltarPara="/sacola" />

      <fieldset className="opcoes duas">
        <legend>Como você quer receber?</legend>
        {loja.entrega && (
          <label><input type="radio" name="tipo" checked={tipo === 'entrega'} onChange={() => setTipo('entrega')} />
            <span><strong>Entrega</strong>{loja.tempoEntrega}</span></label>
        )}
        {loja.retirada && (
          <label><input type="radio" name="tipo" checked={tipo === 'retirada'} onChange={() => setTipo('retirada')} />
            <span><strong>Retirada na loja</strong>{loja.tempoRetirada}</span></label>
        )}
      </fieldset>
      {tipo === 'retirada' && loja.endereco && <p className="nota">Retire em {loja.endereco}</p>}

      {tipo === 'entrega' && (
        <>
          {cliente.enderecos.length > 0 && (
            <fieldset className="opcoes">
              <legend>Onde entregar?</legend>
              {cliente.enderecos.map((e) => (
                <label key={e.id}><input type="radio" name="endereco" checked={enderecoId === e.id} onChange={() => setEnderecoId(e.id)} />
                  <span>{enderecoEmLinha(e)}</span></label>
              ))}
              {cliente.enderecos.length < 5 && (
                <label><input type="radio" name="endereco" checked={enderecoId === 'novo'} onChange={() => setEnderecoId('novo')} />
                  <span>Outro endereço</span></label>
              )}
            </fieldset>
          )}
          {faltaEndereco && (
            <form className="formulario caixa" onSubmit={salvarEndereco}>
              <h2>Novo endereço</h2>
              <CamposEndereco valor={novo} aoMudar={setNovo} bairros={loja.bairros} outros={loja.atendeOutrosBairros} />
              <button className="botao claro">Usar este endereço</button>
            </form>
          )}
        </>
      )}

      <fieldset className="opcoes duas">
        <legend>Como vai pagar?</legend>
        {loja.pagamentos.map((p) => (
          <label key={p}><input type="radio" name="pagamento" checked={pagamento === p} onChange={() => { setPagamento(p); setErro(''); }} />
            <span>{PAGAMENTOS[p]}</span></label>
        ))}
      </fieldset>
      {pagamento === 'dinheiro' && <CampoDinheiro rotulo="Precisa de troco para quanto?" dica="Deixe em branco se não precisar." valor={trocoPara} aoMudar={(v) => setTrocoPara(v || null)} />}
      {pagamento === 'pix' && <p className="nota">{loja.chavePix ? 'A chave Pix aparece na próxima tela.' : 'A loja envia a chave Pix pelo WhatsApp.'}</p>}

      <Campo rotulo="Observação do pedido (opcional)" maxLength="300" value={observacao} onChange={(e) => setObservacao(e.target.value)} />

      <form className="cupom" onSubmit={(e) => { e.preventDefault(); setErroCupom(''); setCupom(codigo.trim().toUpperCase()); }}>
        {cupom
          ? <p className="nota">Cupom {cupom} aplicado. <button type="button" className="texto" onClick={() => { setCupom(''); setCodigo(''); }}>Remover</button></p>
          : <><Campo rotulo="Cupom de desconto" value={codigo} autoCapitalize="characters" onChange={(e) => setCodigo(e.target.value)} /><button className="botao claro" disabled={!codigo.trim() || faltaEndereco}>Aplicar</button></>}
        <Erro>{erroCupom}</Erro>
      </form>

      <dl className="conta">
        <div><dt>Subtotal</dt><dd>{reais(sacola.subtotal)}</dd></div>
        {tipo === 'entrega' && <div><dt>Entrega</dt><dd>{conta ? (conta.taxa ? reais(conta.taxa) : 'Grátis') : '–'}</dd></div>}
        {conta?.desconto > 0 && <div><dt>Desconto</dt><dd>- {reais(conta.desconto)}</dd></div>}
        <div className="total"><dt>Total</dt><dd>{conta ? reais(conta.total) : '–'}</dd></div>
      </dl>

      <div className="barra-acao">
        <Erro>{erro}</Erro>
        {!situacao.aberta && <Erro>{situacao.texto}.</Erro>}
        {abaixoDoMinimo && <p className="erro">O mínimo para entrega é {reais(loja.pedidoMinimo)}. <Link to="/">Adicionar itens</Link></p>}
        <button type="button" className="botao" disabled={!conta || enviando || abaixoDoMinimo || !situacao.aberta} onClick={enviar}>
          <span>{enviando ? 'Enviando…' : loja.whatsapp ? 'Enviar pedido pelo WhatsApp' : 'Enviar pedido'}</span>
        </button>
      </div>
    </div>
  );
}
