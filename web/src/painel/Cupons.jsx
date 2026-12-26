import { useState } from 'react';
import { reais } from '@/formato.js';
import { excluir, put } from '../api.js';
import { Campo, CampoDinheiro, Erro, Interruptor, Janela } from '../componentes/Pecas.jsx';

const NOVO = { codigo: '', tipo: 'percentual', valor: 10, minimo: 0, validade: '', primeiraCompra: false, ativo: true };
const descrever = (c) => [
  { percentual: `${c.valor}% de desconto`, valor: `${reais(c.valor)} de desconto`, frete: 'Entrega grátis' }[c.tipo],
  c.minimo > 0 && `a partir de ${reais(c.minimo)}`,
  c.primeiraCompra && 'só na primeira compra',
  c.validade && `até ${c.validade.split('-').reverse().join('/')}`,
].filter(Boolean).join(', ');

export default function Cupons({ cardapio, recarregar, avisar }) {
  const [cupom, setCupom] = useState(null);
  return (
    <>
      <div className="titulo-acao"><h1>Cupons</h1><button type="button" className="botao claro" onClick={() => setCupom(NOVO)}>Novo cupom</button></div>
      <ul className="linhas">
        {cardapio.cupons.map((c) => (
          <li key={c.id} className={c.ativo ? '' : 'apagado'}>
            <div><strong>{c.codigo}</strong><p>{descrever(c)}{!c.ativo && ' (desligado)'}</p></div>
            <button type="button" className="texto" onClick={() => setCupom(c)}>Editar</button>
          </li>
        ))}
      </ul>
      {!cardapio.cupons.length && <p className="nada">Crie um cupom e divulgue o código nas redes da loja.</p>}
      {cupom && <Formulario inicial={cupom} aoFechar={() => setCupom(null)} aoSalvar={async (t) => { await recarregar(); setCupom(null); avisar(t); }} />}
    </>
  );
}

function Formulario({ inicial, aoFechar, aoSalvar }) {
  const [c, setC] = useState(inicial);
  const [erro, setErro] = useState('');
  const mudar = (d) => setC((x) => ({ ...x, ...d }));
  const salvar = async (e) => {
    e.preventDefault();
    try { await put(`/painel/cupons/${c.id ?? 'novo'}`, c); await aoSalvar('Cupom salvo'); } catch (f) { setErro(f.message); }
  };
  const apagar = async () => {
    if (!window.confirm(`Excluir o cupom ${inicial.codigo}?`)) return;
    try { await excluir(`/painel/cupons/${c.id}`); await aoSalvar('Cupom excluído'); } catch (f) { setErro(f.message); }
  };
  return (
    <Janela titulo={c.id ? 'Editar cupom' : 'Novo cupom'} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={salvar}>
        <Campo rotulo="Código" required maxLength="20" autoCapitalize="characters" value={c.codigo} onChange={(e) => mudar({ codigo: e.target.value.toUpperCase() })} />
        <Campo rotulo="Tipo de desconto">
          {(id) => (
            <select id={id} value={c.tipo} onChange={(e) => mudar({ tipo: e.target.value, valor: e.target.value === 'valor' ? 500 : 10 })}>
              <option value="percentual">Porcentagem do pedido</option><option value="valor">Valor em reais</option><option value="frete">Entrega grátis</option>
            </select>
          )}
        </Campo>
        {c.tipo === 'percentual' && <Campo rotulo="Desconto (%)" type="number" min="1" max="100" required value={c.valor} onChange={(e) => mudar({ valor: Number(e.target.value) })} />}
        {c.tipo === 'valor' && <CampoDinheiro rotulo="Desconto (R$)" valor={c.valor} aoMudar={(valor) => mudar({ valor })} />}
        <CampoDinheiro rotulo="Pedido mínimo (R$)" dica="0,00 vale para qualquer valor." valor={c.minimo} aoMudar={(minimo) => mudar({ minimo })} />
        <Campo rotulo="Vale até (opcional)" type="date" value={c.validade ?? ''} onChange={(e) => mudar({ validade: e.target.value })} />
        <Interruptor ligado={c.primeiraCompra} aoMudar={(primeiraCompra) => mudar({ primeiraCompra })}>Só na primeira compra do cliente</Interruptor>
        <Interruptor ligado={c.ativo} aoMudar={(ativo) => mudar({ ativo })}>Cupom ligado</Interruptor>
        <Erro>{erro}</Erro>
        <button className="botao">Salvar cupom</button>
        {c.id && <button type="button" className="texto perigo" onClick={apagar}>Excluir cupom</button>}
      </form>
    </Janela>
  );
}
