import { Link, useNavigate } from 'react-router-dom';
import { reais } from '@/formato.js';
import { Copo } from '../componentes/Ilustracao.jsx';
import { Quantidade } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';

export default function Sacola() {
  const { cardapio: { loja, situacao }, sacola } = useApp();
  const ir = useNavigate();

  if (!sacola.linhas.length) {
    return (
      <div className="vazio">
        <Copo cheio={0} />
        <h1>Sua sacola está vazia</h1>
        <p>Escolha um tamanho e monte seu açaí.</p>
        <Link className="botao" to="/">Ver o cardápio</Link>
      </div>
    );
  }
  const falta = loja.freteGratisAcima - sacola.subtotal;
  return (
    <div className="pagina">
      <h1>Sacola</h1>
      <ul className="itens">
        {sacola.itens.map(({ linha, item, nome, problema }) => (
          <li key={linha.uid}>
            <div className="item-topo">
              <h2>{item ? `${item.nome}${item.tamanho ? ` ${item.tamanho}` : ''}` : nome}</h2>
              {item && <strong>{reais(item.total)}</strong>}
            </div>
            {item?.grupos.map((g) => <p key={g.nome}>{g.nome}: {g.opcoes.map((o) => o.nome).join(', ')}</p>)}
            {item?.observacao && <p>Obs.: {item.observacao}</p>}
            {problema && <p className="erro">{problema}</p>}
            <div className="item-acoes">
              {item && <Quantidade valor={linha.quantidade} aoMudar={(quantidade) => sacola.trocar(linha.uid, { quantidade })} />}
              {item && <Link className="texto" to={`/produto/${linha.produtoId}?editar=${linha.uid}`}>Editar</Link>}
              <button type="button" className="texto" onClick={() => sacola.tirar(linha.uid)}>Remover</button>
            </div>
          </li>
        ))}
      </ul>
      {loja.entrega && loja.freteGratisAcima > 0 && (
        <p className="nota">{falta > 0 ? `Faltam ${reais(falta)} para a entrega sair grátis.` : 'Você ganhou entrega grátis.'}</p>
      )}
      <Link className="botao claro" to="/">Adicionar mais itens</Link>
      <div className="fechar-conta">
        {!situacao.aberta && <p className="erro">{situacao.texto}. Sua sacola fica guardada até lá.</p>}
        {sacola.comProblema && <p className="erro">Remova os itens indisponíveis para continuar.</p>}
        <button type="button" className="botao" disabled={!situacao.aberta || sacola.comProblema} onClick={() => ir('/finalizar')}>
          <span>Continuar</span><span>{reais(sacola.subtotal)}</span>
        </button>
      </div>
    </div>
  );
}
