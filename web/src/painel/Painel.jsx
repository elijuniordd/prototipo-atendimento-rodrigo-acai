import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, post } from '../api.js';
import { Campo, Carregando, Erro } from '../componentes/Pecas.jsx';
import { useAtualizacao } from '../util.js';
import Clientes from './Clientes.jsx';
import Cupons from './Cupons.jsx';
import EditarCardapio from './EditarCardapio.jsx';
import EditarLoja from './EditarLoja.jsx';
import FilaDePedidos from './FilaDePedidos.jsx';
import Vendas from './Vendas.jsx';
import { ligarSom, tocar } from './som.js';

export default function Painel() {
  const [dentro, setDentro] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => { api('/painel/sessao').then((s) => setDentro(s.dentro)).catch((e) => setErro(e.message)); }, []);
  if (erro) return <div className="pagina"><Erro>{erro}</Erro></div>;
  if (dentro === null) return <Carregando />;
  return dentro ? <Dentro aoSair={() => setDentro(false)} /> : <Login aoEntrar={() => setDentro(true)} />;
}

function Login({ aoEntrar }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const entrar = async (e) => {
    e.preventDefault();
    ligarSom();
    try { await post('/painel/entrar', { senha }); aoEntrar(); } catch (f) { setErro(f.message); }
  };
  return (
    <main className="login-painel">
      <form className="formulario" onSubmit={entrar}>
        <h1>Painel da loja</h1>
        <Campo rotulo="Senha" type="password" autoComplete="current-password" required autoFocus value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Erro>{erro}</Erro>
        <button className="botao">Entrar</button>
      </form>
    </main>
  );
}

function Dentro({ aoSair }) {
  const [fila, setFila] = useState(null);
  const [cardapio, setCardapio] = useState(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(null);
  const [somLigado, setSomLigado] = useState(ligarSom);

  const tratar = useCallback((e) => { if (e.status === 401) aoSair(); else setErro(e.message); }, [aoSair]);
  const buscarFila = useCallback(async () => {
    try {
      const f = await api('/painel/pedidos');
      setFila(f);
      setErro('');
      const novos = f.pedidos.filter((p) => p.status === 'recebido').length;
      document.title = novos ? `(${novos}) Pedido novo` : 'Painel da loja';
      if (novos) tocar();
    } catch (e) { tratar(e); }
  }, [tratar]);
  const buscarCardapio = useCallback(async () => {
    try { setCardapio(await api('/painel/cardapio')); } catch (e) { tratar(e); }
  }, [tratar]);
  // Continua buscando com a aba em segundo plano, para o som tocar mesmo com outra janela na frente.
  useAtualizacao(buscarFila, 5000, true, true);
  useEffect(() => { buscarCardapio(); }, [buscarCardapio]);

  useEffect(() => {
    if (somLigado) return undefined;
    const ligar = () => setSomLigado(ligarSom());
    window.addEventListener('pointerdown', ligar);
    return () => window.removeEventListener('pointerdown', ligar);
  }, [somLigado]);

  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const sair = async () => { try { await post('/painel/sair'); aoSair(); } catch (e) { tratar(e); } };
  if (!fila || !cardapio) return erro ? <div className="pagina"><Erro>{erro}</Erro></div> : <Carregando />;

  const novos = fila.pedidos.filter((p) => p.status === 'recebido').length;
  const comum = { cardapio, recarregar: buscarCardapio, avisar: setAviso };
  return (
    <div className="painel">
      <header className="painel-topo">
        <strong>{cardapio.loja.nome}</strong>
        <span className={fila.situacao.aberta ? 'aberto' : 'fechado'}>{fila.situacao.texto}</span>
        <button type="button" className="texto" onClick={sair}>Sair</button>
      </header>
      <nav className="painel-menu" aria-label="Painel">
        <NavLink to="/painel" end>Pedidos{novos > 0 && <b>{novos}</b>}</NavLink>
        <NavLink to="/painel/vendas">Vendas</NavLink>
        <NavLink to="/painel/cardapio">Cardápio</NavLink>
        <NavLink to="/painel/cupons">Cupons</NavLink>
        <NavLink to="/painel/clientes">Clientes</NavLink>
        <NavLink to="/painel/loja">Loja</NavLink>
      </nav>
      <main className="painel-corpo">
        {!cardapio.loja.whatsapp && (
          <p className="alerta">Falta o número do WhatsApp da loja. Sem ele, os pedidos chegam só neste painel. <NavLink to="/painel/loja">Preencher agora</NavLink></p>
        )}
        {!somLigado && <p className="alerta">Toque em qualquer lugar da tela para ligar o som de pedido novo.</p>}
        <Erro>{erro && `${erro} A lista pode estar desatualizada.`}</Erro>
        <Routes>
          <Route index element={<FilaDePedidos fila={fila} loja={cardapio.loja} atualizar={buscarFila} avisar={setAviso} />} />
          <Route path="vendas" element={<Vendas hoje={fila.hoje} loja={cardapio.loja} avisar={setAviso} />} />
          <Route path="cardapio" element={<EditarCardapio {...comum} />} />
          <Route path="cupons" element={<Cupons {...comum} />} />
          <Route path="clientes" element={<Clientes avisar={setAviso} />} />
          <Route path="loja" element={<EditarLoja {...comum} />} />
          <Route path="*" element={<Navigate to="/painel" replace />} />
        </Routes>
      </main>
      <div className="aviso" role="status" aria-live="polite">{aviso && <span>{aviso}</span>}</div>
    </div>
  );
}
