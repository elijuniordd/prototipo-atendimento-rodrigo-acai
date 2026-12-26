import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { reais } from '@/formato.js';
import { limitesDoGrupo, montarItem } from '@/pedido.js';
import { FotoProduto } from '../componentes/Ilustracao.jsx';
import { Campo, Erro, Quantidade, Topo, Vazio } from '../componentes/Pecas.jsx';
import { useApp } from '../estado.jsx';

export default function Produto() {
  const { id } = useParams();
  const [busca] = useSearchParams();
  const { cardapio } = useApp();
  const produto = cardapio.produtos.find((p) => p.id === id);
  if (!produto) return <Vazio titulo="Esse produto saiu do cardápio"><Link className="botao" to="/">Ver o cardápio</Link></Vazio>;
  return <Montar key={id + busca} produto={produto} uid={busca.get('editar')} tamanhoInicial={busca.get('tamanho')} />;
}

function Montar({ produto, uid, tamanhoInicial }) {
  const { cardapio, sacola, avisar } = useApp();
  const ir = useNavigate();
  const editando = uid && sacola.linhas.find((l) => l.uid === uid);
  const [linha, setLinha] = useState(() => editando || {
    produtoId: produto.id,
    tamanhoId: produto.tamanhos.find((t) => t.id === tamanhoInicial)?.id ?? produto.tamanhos[0]?.id ?? null,
    opcoes: {}, quantidade: 1, observacao: '',
  });
  const [erro, setErro] = useState('');
  const mudar = (dados) => { setErro(''); setLinha((l) => ({ ...l, ...dados })); };

  const tamanho = produto.tamanhos.find((t) => t.id === linha.tamanhoId) ?? null;
  const grupos = produto.grupos.map((gid) => cardapio.grupos.find((g) => g.id === gid)).filter(Boolean)
    .map((g) => ({ ...g, ...limitesDoGrupo(g, tamanho), opcoes: g.opcoes.filter((o) => o.ativo) }))
    .filter((g) => g.visivel && g.opcoes.length);

  // Fica só o que ainda existe no cardápio e cabe no tamanho atual.
  const opcoes = Object.fromEntries(grupos.map((g) => {
    const marcadas = (linha.opcoes[g.id] ?? []).filter((oid) => g.opcoes.some((o) => o.id === oid));
    return [g.id, g.max ? marcadas.slice(0, g.max) : marcadas];
  }));
  const pronta = { ...linha, tamanhoId: tamanho?.id ?? null, opcoes };
  const nomes = grupos.flatMap((g) => opcoes[g.id].map((oid) => g.opcoes.find((o) => o.id === oid).nome));

  const extras = grupos.reduce((s, g) => s + opcoes[g.id].reduce((x, oid) => x + g.opcoes.find((o) => o.id === oid).preco, 0), 0);
  const total = ((tamanho ? tamanho.preco : produto.preco) + extras) * linha.quantidade;

  const alternar = (g, oid) => {
    const atuais = opcoes[g.id];
    let novas;
    if (atuais.includes(oid)) novas = atuais.filter((x) => x !== oid);
    else if (g.max === 1) novas = [oid];
    else if (g.max && atuais.length >= g.max) return;
    else novas = [...atuais, oid];
    mudar({ opcoes: { ...opcoes, [g.id]: novas } });
  };

  const salvar = () => {
    try { montarItem(cardapio, pronta); } catch (e) { setErro(e.message); return; }
    if (editando) sacola.trocar(uid, pronta); else sacola.somar([pronta]);
    avisar(editando ? 'Item atualizado' : 'Adicionado à sacola');
    ir(editando ? '/sacola' : '/', { replace: true });
  };

  return (
    <div className="montar">
      <div className={produto.imagem ? 'palco com-foto' : 'palco'}>
        <Topo titulo={produto.nome} />
        <div className="palco-copo" style={{ '--escala': produto.tamanhos.length > 1 ? 0.8 + (0.2 * produto.tamanhos.indexOf(tamanho)) / (produto.tamanhos.length - 1) : 1 }}>
          <FotoProduto produto={produto} coberturas={nomes} />
        </div>
      </div>

      <div className="escolhas">
        {produto.descricao && <p className="descricao">{produto.descricao}</p>}

        {produto.tamanhos.length > 1 && (
          <fieldset className="tamanhos">
            <legend>Tamanho</legend>
            {produto.tamanhos.map((t) => (
              <label key={t.id}>
                <input type="radio" name="tamanho" checked={tamanho === t} onChange={() => mudar({ tamanhoId: t.id })} />
                <strong>{t.nome}</strong><span>{reais(t.preco)}</span>
              </label>
            ))}
          </fieldset>
        )}

        {grupos.map((g) => {
          const marcadas = opcoes[g.id];
          const cheio = g.max > 1 && marcadas.length >= g.max;
          const regra = g.max
            ? `${marcadas.length} de ${g.max}${g.porTamanho && g.opcoes.every((o) => !o.preco) ? ' inclusos' : ''}`
            : g.min ? `Escolha pelo menos ${g.min}` : 'Quantos quiser';
          return (
            <fieldset key={g.id} className="grupo">
              <legend><span>{g.nome}</span> <small>{regra}{g.min > 0 && g.max > 0 && ', obrigatório'}</small></legend>
              {g.opcoes.map((o) => {
                const marcada = marcadas.includes(o.id);
                return (
                  <label key={o.id} className={cheio && !marcada ? 'travada' : ''}>
                    <input type="checkbox" checked={marcada} disabled={cheio && !marcada} onChange={() => alternar(g, o.id)} />
                    <span>{o.nome}</span>
                    {o.preco > 0 && <b>+ {reais(o.preco)}</b>}
                  </label>
                );
              })}
            </fieldset>
          );
        })}

        <Campo rotulo="Alguma observação?">
          {(cid) => <textarea id={cid} rows="2" maxLength="200" placeholder="Ex.: leite condensado à parte" value={linha.observacao} onChange={(e) => mudar({ observacao: e.target.value })} />}
        </Campo>
      </div>

      <div className="barra-acao">
        <Erro>{erro}</Erro>
        <Quantidade valor={linha.quantidade} aoMudar={(quantidade) => mudar({ quantidade })} />
        <button type="button" className="botao" onClick={salvar}>
          <span>{editando ? 'Salvar item' : 'Adicionar'}</span><span>{reais(total)}</span>
        </button>
      </div>
    </div>
  );
}
