import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { limparTelefone, mascararTelefone } from '@/formato.js';
import { post } from '../api.js';
import { Campo, CampoTelefone, CamposEndereco, Erro, Interruptor, Topo } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';

const PERGUNTAS = {
  numero: { rotulo: 'Qual o número da sua casa?', dica: 'Só para confirmar que é você. É o número do primeiro endereço que você cadastrou.' },
  rua: { rotulo: 'Qual o nome da sua rua?', dica: 'Só para confirmar que é você. Escreva como no cadastro.' },
  nome: { rotulo: 'Qual o seu primeiro nome?', dica: 'Só para confirmar que é você.' },
};

export default function Entrar() {
  const { cardapio: { loja }, cliente, setCliente } = useApp();
  const [busca] = useSearchParams();
  const [passo, setPasso] = useState('telefone');
  const [telefone, setTelefone] = useState('');
  const [desafio, setDesafio] = useState(null);
  const [resposta, setResposta] = useState('');
  const [nome, setNome] = useState('');
  const [endereco, setEndereco] = useState({});
  const [soRetiro, setSoRetiro] = useState(!loja.entrega);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Só caminhos deste site, nunca um endereço externo colocado no link.
  const volta = /^\/[a-z]/.test(busca.get('volta') ?? '') ? busca.get('volta') : '/conta';
  if (cliente) return <Navigate to={volta} replace />;

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    if (!limparTelefone(telefone)) { setErro('Confira o telefone: use DDD e número.'); return; }
    setEnviando(true);
    try {
      if (passo === 'telefone') {
        const r = await post('/cliente/identificar', { telefone });
        setDesafio(r.desafio);
        setPasso(r.existe ? 'confirmar' : 'cadastro');
      } else if (passo === 'confirmar') setCliente(await post('/cliente/entrar', { telefone, resposta }));
      else setCliente(await post('/cliente/cadastrar', { telefone, nome, endereco: soRetiro ? null : endereco }));
    } catch (falha) { setErro(falha.message); } finally { setEnviando(false); }
  };
  const trocar = () => { setPasso('telefone'); setErro(''); setResposta(''); };

  return (
    <div className="pagina">
      <Topo titulo={{ telefone: 'Seu telefone', confirmar: 'Que bom te ver de novo', cadastro: 'Seus dados' }[passo]} />
      <form onSubmit={enviar} className="formulario" key={passo}>
        {passo === 'telefone' && (
          <>
            <p>Com ele você entra, faz o pedido e acompanha tudo. Sem senha.</p>
            <CampoTelefone valor={telefone} aoMudar={setTelefone} required autoFocus />
          </>
        )}
        {passo !== 'telefone' && (
          <p>{mascararTelefone(telefone)} <button type="button" className="texto" onClick={trocar}>Trocar</button></p>
        )}
        {passo === 'confirmar' && (
          <Campo {...PERGUNTAS[desafio]} required autoFocus inputMode={desafio === 'numero' ? 'numeric' : 'text'} autoComplete="off"
            value={resposta} onChange={(e) => setResposta(e.target.value)} />
        )}
        {passo === 'cadastro' && (
          <>
            <Campo rotulo="Seu nome" required autoFocus autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
            {loja.entrega && loja.retirada && <Interruptor ligado={soRetiro} aoMudar={setSoRetiro}>Só vou retirar na loja</Interruptor>}
            {!soRetiro && <CamposEndereco valor={endereco} aoMudar={setEndereco} bairros={loja.bairros} outros={loja.atendeOutrosBairros} />}
            <p className="miudo">Usamos seus dados só para fazer e entregar seus pedidos. Você pode excluir a conta quando quiser.</p>
          </>
        )}
        <Erro>{erro}</Erro>
        <button className="botao" disabled={enviando}>{passo === 'cadastro' ? 'Criar cadastro' : passo === 'confirmar' ? 'Entrar' : 'Continuar'}</button>
      </form>
    </div>
  );
}
