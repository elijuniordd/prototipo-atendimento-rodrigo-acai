import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/figtree';
import './estilo.css';
import { Component, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { reais } from '@/formato.js';
import { Provedor, useApp } from './estado.jsx';
import { IconeCardapio, IconeConta, IconePedidos, IconeSacola } from './componentes/Icones.jsx';
import { Carregando, Vazio } from './componentes/Pecas.jsx';
import Cardapio from './paginas/Cardapio.jsx';
import Produto from './paginas/Produto.jsx';
import Sacola from './paginas/Sacola.jsx';
import Entrar from './paginas/Entrar.jsx';
import Finalizar from './paginas/Finalizar.jsx';
import Pedidos from './paginas/Pedidos.jsx';
import Pedido from './paginas/Pedido.jsx';
import Conta from './paginas/Conta.jsx';

const Painel = lazy(() => import('./painel/Painel.jsx'));

class Protecao extends Component {
  state = { quebrou: false };

  static getDerivedStateFromError() { return { quebrou: true }; }

  render() {
    if (!this.state.quebrou) return this.props.children;
    return (
      <Vazio titulo="A página não carregou">
        <button type="button" className="botao" onClick={() => window.location.reload()}>Recarregar</button>
      </Vazio>
    );
  }
}

function VoltarAoTopo() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Loja() {
  const { cardapio, erro, recarregar, sacola } = useApp();
  const { pathname } = useLocation();
  const nome = cardapio?.loja.nome;
  useEffect(() => { if (nome) document.title = nome; }, [nome]);

  if (!cardapio) {
    return erro
      ? <Vazio titulo="Não deu para abrir o cardápio"><p>{erro}</p><button type="button" className="botao" onClick={recarregar}>Tentar de novo</button></Vazio>
      : <Carregando />;
  }
  // Nas telas de montar e finalizar, a barra de baixo é da ação principal.
  const semMenu = /^\/(produto|finalizar|entrar)/.test(pathname);
  return (
    <div className={semMenu ? 'loja sem-menu' : 'loja'}>
      <main><Outlet /></main>
      <nav className="menu" aria-label="Principal">
        <NavLink to="/" end><IconeCardapio />Cardápio</NavLink>
        <NavLink to="/sacola" className={sacola.quantidade ? 'cheia' : ''}>
          <span className="com-numero"><IconeSacola />{sacola.quantidade > 0 && <b>{sacola.quantidade}</b>}</span>
          {sacola.quantidade ? reais(sacola.subtotal) : 'Sacola'}
        </NavLink>
        <NavLink to="/pedidos"><IconePedidos />Pedidos</NavLink>
        <NavLink to="/conta"><IconeConta />Conta</NavLink>
      </nav>
    </div>
  );
}

createRoot(document.getElementById('app')).render(
  <Protecao>
    <BrowserRouter>
      <VoltarAoTopo />
      <Routes>
        <Route path="/painel/*" element={<Suspense fallback={<Carregando />}><Painel /></Suspense>} />
        <Route element={<Provedor><Loja /></Provedor>}>
          <Route index element={<Cardapio />} />
          <Route path="produto/:id" element={<Produto />} />
          <Route path="sacola" element={<Sacola />} />
          <Route path="entrar" element={<Entrar />} />
          <Route path="finalizar" element={<Finalizar />} />
          <Route path="pedidos" element={<Pedidos />} />
          <Route path="pedido/:token" element={<Pedido />} />
          <Route path="conta" element={<Conta />} />
          <Route path="*" element={<Vazio titulo="Página não encontrada"><a className="botao" href="/">Ver o cardápio</a></Vazio>} />
        </Route>
      </Routes>
    </BrowserRouter>
  </Protecao>,
);
