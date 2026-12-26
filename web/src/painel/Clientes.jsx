import { useEffect, useState } from 'react';
import { enderecoEmLinha, linkWhatsApp, mascararTelefone, reais } from '@/formato.js';
import { api, post } from '../api.js';
import { Campo, Erro } from '../componentes/Pecas.jsx';
import { dataDe } from '../util.js';

export default function Clientes({ avisar }) {
  const [busca, setBusca] = useState('');
  const [clientes, setClientes] = useState(null);
  const [erro, setErro] = useState('');
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(async () => {
      try { const c = await api(`/painel/clientes?busca=${encodeURIComponent(busca)}`); if (vivo) { setClientes(c); setErro(''); } } catch (e) { if (vivo) setErro(e.message); }
    }, 250);
    return () => { vivo = false; clearTimeout(t); };
  }, [busca, vez]);
  const liberar = async (c) => {
    if (!window.confirm(`Liberar o acesso de ${c.nome}? Os endereços salvos serão apagados e a pessoa entra confirmando o primeiro nome.`)) return;
    try { await post(`/painel/clientes/${c.id}/liberar`); avisar('Acesso liberado'); setVez((v) => v + 1); } catch (e) { setErro(e.message); }
  };
  return (
    <>
      <h1>Clientes</h1>
      <Campo rotulo="Buscar por nome ou telefone" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <Erro>{erro}</Erro>
      <ul className="linhas">
        {clientes?.map((c) => (
          <li key={c.id}>
            <div>
              <strong>{c.nome}</strong>
              <p><a href={linkWhatsApp(c.telefone)} target="_blank" rel="noreferrer">{mascararTelefone(c.telefone)}</a></p>
              {c.enderecos[0] && <p>{enderecoEmLinha(c.enderecos[0])}</p>}
              <p>{c.pedidos ? `${c.pedidos} ${c.pedidos === 1 ? 'pedido' : 'pedidos'}, ${reais(c.gasto)}, último em ${dataDe(c.ultimo)}` : 'Ainda não pediu'}</p>
            </div>
            <button type="button" className="texto" onClick={() => liberar(c)}>Liberar acesso</button>
          </li>
        ))}
      </ul>
      {clientes && !clientes.length && <p className="nada">{busca ? 'Nenhum cliente encontrado.' : 'Os clientes aparecem aqui depois do cadastro.'}</p>}
    </>
  );
}
