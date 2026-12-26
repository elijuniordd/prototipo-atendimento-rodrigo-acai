import { useState } from 'react';
import { Link } from 'react-router-dom';
import { linkWhatsApp, normalizar, reais } from '@/formato.js';
import { DIAS, horarioDoDia } from '@/loja.js';
import { Copo, FotoProduto } from '../componentes/Ilustracao.jsx';
import { useApp } from '../estado.jsx';

const VITRINE = [['Banana', 'Granola'], ['Morango', 'Leite condensado'], ['Leite em pó', 'Confete', 'Banana']];

function precoDe(p) {
  if (!p.tamanhos.length) return reais(p.preco);
  const menor = Math.min(...p.tamanhos.map((t) => t.preco));
  return p.tamanhos.length > 1 ? `a partir de ${reais(menor)}` : reais(menor);
}

/** O balcão: os tamanhos do produto em destaque, em pé, prontos para tocar e montar. */
function Balcao({ produto }) {
  const n = produto.tamanhos.length;
  return (
    <div className="balcao">
      {produto.tamanhos.map((t, i) => (
        <Link key={t.id} to={`/produto/${produto.id}?tamanho=${t.id}`} aria-label={`Montar ${produto.nome} ${t.nome}, ${reais(t.preco)}`}>
          <Copo coberturas={VITRINE[i % 3]} style={{ width: `${n > 1 ? 66 + (34 * i) / (n - 1) : 100}%` }} />
          <span><strong>{t.nome}</strong>{reais(t.preco)}</span>
        </Link>
      ))}
    </div>
  );
}

export default function Cardapio() {
  const { cardapio: { loja, situacao, categorias, produtos } } = useApp();
  const [busca, setBusca] = useState('');
  const estrela = produtos.find((p) => p.destaque && !p.imagem && p.ilustracao === 'copo' && p.tamanhos.length > 1 && p.tamanhos.length <= 4);
  const procura = normalizar(busca);
  const grupos = categorias.map((c) => ({
    ...c,
    produtos: produtos.filter((p) => p.categoriaId === c.id && normalizar(`${p.nome} ${p.descricao}`).includes(procura))
      .sort((a, b) => b.destaque - a.destaque),
  })).filter((c) => c.produtos.length);

  const taxas = [...loja.bairros.map((b) => b.taxa), ...(loja.atendeOutrosBairros ? [loja.taxaPadrao] : [])];
  const menorTaxa = Math.min(...taxas);

  return (
    <>
      <header className={estrela ? 'fachada' : 'fachada simples'}>
        <h1>{loja.nome}</h1>
        <p>{loja.descricao}</p>
        {estrela && <Balcao produto={estrela} />}
      </header>

      <dl className="informacoes">
        <div><dt className="so-leitor">Funcionamento</dt><dd className={situacao.aberta ? 'aberto' : 'fechado'}>{situacao.texto}</dd></div>
        {loja.entrega && (
          <div>
            <dt>Entrega</dt>
            <dd>{loja.tempoEntrega}{taxas.length > 0 && `, ${menorTaxa === Math.max(...taxas) ? '' : 'a partir de '}${menorTaxa ? reais(menorTaxa) : 'grátis'}`}</dd>
          </div>
        )}
        {loja.retirada && <div><dt>Retirada</dt><dd>{loja.tempoRetirada}</dd></div>}
        {loja.entrega && loja.pedidoMinimo > 0 && <div><dt>Pedido mínimo</dt><dd>{reais(loja.pedidoMinimo)}</dd></div>}
        {loja.entrega && loja.freteGratisAcima > 0 && <div><dt>Entrega grátis</dt><dd>acima de {reais(loja.freteGratisAcima)}</dd></div>}
      </dl>

      {(categorias.length > 1 || produtos.length > 8) && (
        <div className="categorias">
          <nav aria-label="Categorias">
            {grupos.map((c) => <a key={c.id} href={`#${c.id}`}>{c.nome}</a>)}
          </nav>
          {produtos.length > 8 && (
            <input type="search" placeholder="Buscar" aria-label="Buscar no cardápio" value={busca} onChange={(e) => setBusca(e.target.value)} />
          )}
        </div>
      )}

      {grupos.map((c) => (
        <section key={c.id} id={c.id} className="categoria">
          <h2>{c.nome}</h2>
          <ul>
            {c.produtos.map((p) => (
              <li key={p.id}>
                <Link to={`/produto/${p.id}`}>
                  <div>
                    <h3>{p.nome}</h3>
                    {p.descricao && <p>{p.descricao}</p>}
                    <strong>{precoDe(p)}</strong>
                  </div>
                  <span className="foto"><FotoProduto produto={p} coberturas={['Banana', 'Granola', 'Morango']} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!grupos.length && <p className="nada">{busca ? `Nada encontrado para "${busca}".` : 'O cardápio está sendo montado. Volte daqui a pouco.'}</p>}

      <footer className="rodape">
        <div>
          <h2>Horários</h2>
          <table>
            <tbody>
              {loja.horarios.map((h, i) => (
                <tr key={DIAS[i]}><th scope="row">{DIAS[i]}</th><td>{horarioDoDia(h)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        {(loja.endereco || loja.whatsapp) && (
          <div>
            <h2>Fale com a gente</h2>
            {loja.endereco && <p>{loja.endereco}</p>}
            {loja.whatsapp && <p><a href={linkWhatsApp(loja.whatsapp)} target="_blank" rel="noreferrer">Chamar no WhatsApp</a></p>}
          </div>
        )}
      </footer>
    </>
  );
}
