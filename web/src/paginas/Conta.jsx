import { useState } from 'react';
import { Link } from 'react-router-dom';
import { enderecoEmLinha, mascararTelefone } from '@/formato.js';
import { excluir, post, put } from '../api.js';
import { Campo, CamposEndereco, Carregando, Erro, Janela } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';

export default function Conta() {
  const { cliente } = useApp();
  if (cliente === undefined) return <Carregando />;
  if (!cliente) {
    return (
      <div className="vazio"><h1>Sua conta</h1><p>Entre com seu telefone. Não precisa de senha.</p>
        <Link className="botao" to="/entrar">Entrar com telefone</Link></div>
    );
  }
  return <Dados />;
}

function Dados() {
  const { cardapio: { loja }, cliente, setCliente, avisar } = useApp();
  const [nome, setNome] = useState(cliente.nome);
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState('');

  const salvar = async (dados, recado) => {
    setErro('');
    try {
      setCliente(await put('/cliente', { nome: cliente.nome, enderecos: cliente.enderecos, ...dados }));
      setEditando(null);
      avisar(recado);
    } catch (e) { setErro(e.message); }
  };
  const salvarEndereco = (e) => {
    e.preventDefault();
    const lista = editando.id
      ? cliente.enderecos.map((x) => (x.id === editando.id ? editando : x))
      : [...cliente.enderecos, editando];
    salvar({ enderecos: lista }, 'Endereço salvo');
  };
  const sair = async () => {
    try { await post('/cliente/sair'); setCliente(null); } catch (e) { setErro(e.message); }
  };
  const apagar = async () => {
    if (!window.confirm('Excluir sua conta? Seu nome, telefone e endereços serão apagados.')) return;
    try { await excluir('/cliente'); setCliente(null); avisar('Conta excluída'); } catch (e) { setErro(e.message); }
  };

  return (
    <div className="pagina">
      <h1>Sua conta</h1>
      {!editando && <Erro>{erro}</Erro>}
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); salvar({ nome }, 'Nome salvo'); }}>
        <p>{mascararTelefone(cliente.telefone)}</p>
        <Campo rotulo="Seu nome" required value={nome} onChange={(e) => setNome(e.target.value)} />
        {nome !== cliente.nome && <button className="botao claro">Salvar nome</button>}
      </form>
      <section>
        <h2>Endereços</h2>
        <ul className="itens">
          {cliente.enderecos.map((e) => (
            <li key={e.id}>
              <p>{enderecoEmLinha(e)}</p>
              <div className="item-acoes">
                <button type="button" className="texto" onClick={() => { setErro(''); setEditando(e); }}>Editar</button>
                <button type="button" className="texto" onClick={() => salvar({ enderecos: cliente.enderecos.filter((x) => x.id !== e.id) }, 'Endereço removido')}>Remover</button>
              </div>
            </li>
          ))}
        </ul>
        {cliente.enderecos.length < 5 && <button type="button" className="botao claro" onClick={() => { setErro(''); setEditando({}); }}>Adicionar endereço</button>}
      </section>
      <div className="item-acoes">
        <button type="button" className="texto" onClick={sair}>Sair deste aparelho</button>
        <button type="button" className="texto perigo" onClick={apagar}>Excluir conta</button>
      </div>
      {editando && (
        <Janela titulo={editando.id ? 'Editar endereço' : 'Novo endereço'} aoFechar={() => setEditando(null)}>
          <form className="formulario" onSubmit={salvarEndereco}>
            <CamposEndereco valor={editando} aoMudar={setEditando} bairros={loja.bairros} outros={loja.atendeOutrosBairros} />
            <Erro>{erro}</Erro>
            <button className="botao">Salvar endereço</button>
          </form>
        </Janela>
      )}
    </div>
  );
}
