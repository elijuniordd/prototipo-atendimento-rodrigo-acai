import { useState } from 'react';
import { reais } from '@/formato.js';
import { excluir, post, put } from '../api.js';
import { IconeBaixo, IconeCima, IconeLixo } from '../componentes/Icones.jsx';
import { FotoProduto } from '../componentes/Ilustracao.jsx';
import { Campo, CampoDinheiro, Erro, Interruptor, Janela } from '../componentes/Pecas.jsx';

const novoId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const mover = (lista, i, passo) => {
  const nova = [...lista];
  [nova[i], nova[i + passo]] = [nova[i + passo], nova[i]];
  return nova;
};

function Ordem({ i, total, aoMover, nome }) {
  return (
    <span className="ordem">
      <button type="button" disabled={i === 0} onClick={() => aoMover(-1)} aria-label={`Subir ${nome}`}><IconeCima tamanho={18} /></button>
      <button type="button" disabled={i === total - 1} onClick={() => aoMover(1)} aria-label={`Descer ${nome}`}><IconeBaixo tamanho={18} /></button>
    </span>
  );
}

export default function EditarCardapio({ cardapio, recarregar, avisar }) {
  const [aberto, setAberto] = useState(null); // { lista, dados }
  const { categorias, produtos, grupos } = cardapio;

  const executar = async (acao, recado) => {
    try { await acao(); if (recado) avisar(recado); } catch (e) { avisar(e.message); }
    await recarregar();
  };
  const reordenar = (lista, itens, i, passo) =>
    executar(() => put(`/painel/${lista}/ordem`, { ids: mover(itens, i, passo).map((x) => x.id) }));
  const fechar = () => setAberto(null);
  const salvo = async (recado) => { await recarregar(); fechar(); avisar(recado); };

  const NOVO_PRODUTO = {
    nome: '', descricao: '', categoriaId: categorias[0]?.id, preco: 0, ativo: true, destaque: false,
    ilustracao: 'copo', imagem: null, tamanhos: [], grupos: [],
  };
  return (
    <>
      <div className="titulo-acao">
        <h1>Cardápio</h1>
        <button type="button" className="botao claro" onClick={() => setAberto({ lista: 'categorias', dados: { nome: '' } })}>Nova categoria</button>
        <button type="button" className="botao" disabled={!categorias.length} onClick={() => setAberto({ lista: 'produtos', dados: NOVO_PRODUTO })}>Novo produto</button>
      </div>

      {categorias.map((c, ci) => {
        const daqui = produtos.filter((p) => p.categoriaId === c.id);
        return (
          <section key={c.id}>
            <div className="titulo-acao">
              <h2>{c.nome}</h2>
              <Ordem i={ci} total={categorias.length} nome={c.nome} aoMover={(passo) => reordenar('categorias', categorias, ci, passo)} />
              <button type="button" className="texto" onClick={() => setAberto({ lista: 'categorias', dados: c })}>Editar</button>
            </div>
            <ul className="linhas">
              {daqui.map((p, i) => (
                <li key={p.id} className={p.ativo ? '' : 'apagado'}>
                  <span className="foto pequena"><FotoProduto produto={p} /></span>
                  <div>
                    <strong>{p.nome}</strong>
                    <p>{p.tamanhos.length ? p.tamanhos.map((t) => `${t.nome} ${reais(t.preco)}`).join(', ') : reais(p.preco)}</p>
                    <Interruptor ligado={p.ativo} aoMudar={(ativo) => executar(() => put(`/painel/produtos/${p.id}`, { ...p, ativo }), ativo ? `${p.nome} à venda` : `${p.nome} fora do cardápio`)}>{p.ativo ? 'À venda' : 'Em falta'}</Interruptor>
                  </div>
                  <Ordem i={i} total={daqui.length} nome={p.nome} aoMover={(passo) => reordenar('produtos', daqui, i, passo)} />
                  <button type="button" className="texto" onClick={() => setAberto({ lista: 'produtos', dados: p })}>Editar</button>
                </li>
              ))}
            </ul>
            {!daqui.length && <p className="nada">Nenhum produto aqui ainda.</p>}
          </section>
        );
      })}

      <section>
        <div className="titulo-acao">
          <h2>Complementos e adicionais</h2>
          <button type="button" className="botao claro" onClick={() => setAberto({ lista: 'grupos', dados: { nome: '', min: 0, max: 0, porTamanho: false, opcoes: [] } })}>Novo grupo</button>
        </div>
        <p>Cada grupo pode ser usado em vários produtos. Desligue uma opção quando ela acabar.</p>
        {grupos.map((g) => (
          <div key={g.id} className="grupo-painel">
            <div className="titulo-acao">
              <h3>{g.nome}</h3>
              <button type="button" className="texto" onClick={() => setAberto({ lista: 'grupos', dados: g })}>Editar</button>
            </div>
            <div className="opcoes-painel">
              {g.opcoes.map((o) => (
                <Interruptor key={o.id} ligado={o.ativo} aoMudar={(ativo) => executar(
                  () => put(`/painel/grupos/${g.id}`, { ...g, opcoes: g.opcoes.map((x) => (x.id === o.id ? { ...x, ativo } : x)) }),
                  `${o.nome}: ${ativo ? 'disponível' : 'em falta'}`,
                )}>{o.nome}{o.preco > 0 && ` + ${reais(o.preco)}`}</Interruptor>
              ))}
            </div>
          </div>
        ))}
      </section>

      {aberto?.lista === 'categorias' && <FormCategoria inicial={aberto.dados} aoFechar={fechar} aoSalvar={salvo} />}
      {aberto?.lista === 'produtos' && <FormProduto inicial={aberto.dados} cardapio={cardapio} aoFechar={fechar} aoSalvar={salvo} />}
      {aberto?.lista === 'grupos' && <FormGrupo inicial={aberto.dados} aoFechar={fechar} aoSalvar={salvo} />}
    </>
  );
}

/** Salvar e excluir, iguais para categoria, produto e grupo. */
function useEdicao(lista, nomeTipo, dados, aoSalvar) {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const tentar = async (acao, recado) => {
    setErro('');
    setEnviando(true);
    try { await acao(); await aoSalvar(recado); } catch (e) { setErro(e.message); setEnviando(false); }
  };
  const rodape = (
    <>
      <Erro>{erro}</Erro>
      <button className="botao" disabled={enviando}>Salvar {nomeTipo}</button>
      {dados.id && (
        <button type="button" className="texto perigo" disabled={enviando}
          onClick={() => window.confirm(`Excluir "${dados.nome}"?`) && tentar(() => excluir(`/painel/${lista}/${dados.id}`), 'Excluído')}>
          Excluir {nomeTipo}
        </button>
      )}
    </>
  );
  const salvar = (e) => { e.preventDefault(); tentar(() => put(`/painel/${lista}/${dados.id ?? 'novo'}`, dados), 'Salvo'); };
  return { salvar, rodape, setErro };
}

function FormCategoria({ inicial, aoFechar, aoSalvar }) {
  const [c, setC] = useState(inicial);
  const { salvar, rodape } = useEdicao('categorias', 'categoria', c, aoSalvar);
  return (
    <Janela titulo={c.id ? 'Editar categoria' : 'Nova categoria'} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={salvar}>
        <Campo rotulo="Nome" required maxLength="40" value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} />
        {rodape}
      </form>
    </Janela>
  );
}

/** Diminui a foto no próprio aparelho antes de enviar. */
async function reduzirFoto(arquivo) {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1000 / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  const pincel = tela.getContext('2d');
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, tela.width, tela.height);
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
  return tela.toDataURL('image/jpeg', 0.82);
}

function FormProduto({ inicial, cardapio, aoFechar, aoSalvar }) {
  const [p, setP] = useState(inicial);
  const [subindo, setSubindo] = useState(false);
  const mudar = (d) => setP((x) => ({ ...x, ...d }));
  const { salvar, rodape, setErro } = useEdicao('produtos', 'produto', p, aoSalvar);
  const mudarTamanho = (id, d) => mudar({ tamanhos: p.tamanhos.map((t) => (t.id === id ? { ...t, ...d } : t)) });

  const enviarFoto = async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = '';
    if (!arquivo) return;
    setSubindo(true);
    setErro('');
    try {
      const dados = await reduzirFoto(arquivo).catch(() => { throw new Error('Não deu para abrir essa foto. Use JPG, PNG ou WebP.'); });
      mudar({ imagem: (await post('/painel/imagens', { dados })).id });
    } catch (f) { setErro(f.message); } finally { setSubindo(false); }
  };

  return (
    <Janela titulo={p.id ? 'Editar produto' : 'Novo produto'} aoFechar={aoFechar} larga>
      <form className="formulario" onSubmit={salvar}>
        <Campo rotulo="Nome" required maxLength="80" value={p.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <Campo rotulo="Descrição">{(id) => <textarea id={id} rows="2" maxLength="240" value={p.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />}</Campo>
        <Campo rotulo="Categoria">
          {(id) => <select id={id} value={p.categoriaId} onChange={(e) => mudar({ categoriaId: e.target.value })}>{cardapio.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}
        </Campo>

        <div className="foto-editor">
          <span className="foto"><FotoProduto produto={p} /></span>
          <div>
            <label className="botao claro">
              {subindo ? 'Enviando foto…' : p.imagem ? 'Trocar foto' : 'Enviar foto'}
              <input type="file" className="so-leitor" accept="image/jpeg,image/png,image/webp" disabled={subindo} onChange={enviarFoto} />
            </label>
            {p.imagem ? <button type="button" className="texto" onClick={() => mudar({ imagem: null })}>Usar desenho</button> : (
              <Campo rotulo="Desenho sem foto">
                {(id) => <select id={id} value={p.ilustracao} onChange={(e) => mudar({ ilustracao: e.target.value })}><option value="copo">Copo de açaí</option><option value="barca">Barca</option><option value="vitamina">Copo com canudo</option><option value="garrafa">Garrafa</option></select>}
              </Campo>
            )}
          </div>
        </div>

        <fieldset className="editor-linhas">
          <legend>Tamanhos</legend>
          <p className="miudo">Sem tamanhos, o produto usa um preço só. "Inclusos" é quantos complementos grátis cabem no tamanho.</p>
          {p.tamanhos.map((t) => (
            <div key={t.id} className="linha-tamanho">
              <Campo rotulo="Nome" required maxLength="30" value={t.nome} onChange={(e) => mudarTamanho(t.id, { nome: e.target.value })} />
              <CampoDinheiro rotulo="Preço (R$)" valor={t.preco} aoMudar={(preco) => mudarTamanho(t.id, { preco })} />
              <Campo rotulo="Inclusos" type="number" min="0" max="50" value={t.inclusos} onChange={(e) => mudarTamanho(t.id, { inclusos: Number(e.target.value) })} />
              <button type="button" className="redondo" aria-label={`Remover tamanho ${t.nome}`} onClick={() => mudar({ tamanhos: p.tamanhos.filter((x) => x.id !== t.id) })}><IconeLixo tamanho={20} /></button>
            </div>
          ))}
          <button type="button" className="texto" onClick={() => mudar({ tamanhos: [...p.tamanhos, { id: novoId(), nome: '', preco: 0, inclusos: 0 }] })}>Adicionar tamanho</button>
        </fieldset>
        {!p.tamanhos.length && <CampoDinheiro rotulo="Preço (R$)" valor={p.preco} aoMudar={(preco) => mudar({ preco })} />}

        {cardapio.grupos.length > 0 && (
          <fieldset className="editor-linhas">
            <legend>Complementos e adicionais</legend>
            {cardapio.grupos.map((g) => (
              <Interruptor key={g.id} ligado={p.grupos.includes(g.id)}
                aoMudar={(liga) => mudar({ grupos: cardapio.grupos.map((x) => x.id).filter((id) => (id === g.id ? liga : p.grupos.includes(id))) })}>{g.nome}</Interruptor>
            ))}
          </fieldset>
        )}
        <Interruptor ligado={p.ativo} aoMudar={(ativo) => mudar({ ativo })}>À venda</Interruptor>
        <Interruptor ligado={p.destaque} aoMudar={(destaque) => mudar({ destaque })}>Mostrar primeiro na categoria</Interruptor>
        {rodape}
      </form>
    </Janela>
  );
}

function FormGrupo({ inicial, aoFechar, aoSalvar }) {
  const [g, setG] = useState(inicial);
  const mudar = (d) => setG((x) => ({ ...x, ...d }));
  const mudarOpcao = (id, d) => mudar({ opcoes: g.opcoes.map((o) => (o.id === id ? { ...o, ...d } : o)) });
  const { salvar, rodape } = useEdicao('grupos', 'grupo', g, aoSalvar);
  return (
    <Janela titulo={g.id ? 'Editar grupo' : 'Novo grupo'} aoFechar={aoFechar} larga>
      <form className="formulario" onSubmit={salvar}>
        <Campo rotulo="Nome" required maxLength="40" value={g.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <Interruptor ligado={g.porTamanho} aoMudar={(porTamanho) => mudar({ porTamanho })}>O limite de escolhas depende do tamanho</Interruptor>
        <div className="lado-a-lado">
          <Campo rotulo="Mínimo de escolhas" type="number" min="0" max="50" value={g.min} onChange={(e) => mudar({ min: Number(e.target.value) })} />
          {!g.porTamanho && <Campo rotulo="Máximo" dica="0 é sem limite" type="number" min="0" max="50" value={g.max} onChange={(e) => mudar({ max: Number(e.target.value) })} />}
        </div>
        <fieldset className="editor-linhas">
          <legend>Opções</legend>
          <p className="miudo">Preço 0,00 é opção grátis.</p>
          {g.opcoes.map((o, i) => (
            <div key={o.id} className="linha-opcao">
              <Campo rotulo="Nome" required maxLength="50" value={o.nome} onChange={(e) => mudarOpcao(o.id, { nome: e.target.value })} />
              <CampoDinheiro rotulo="Preço (R$)" valor={o.preco} aoMudar={(preco) => mudarOpcao(o.id, { preco })} />
              <Ordem i={i} total={g.opcoes.length} nome={o.nome} aoMover={(passo) => mudar({ opcoes: mover(g.opcoes, i, passo) })} />
              <button type="button" className="redondo" aria-label={`Remover ${o.nome}`} onClick={() => mudar({ opcoes: g.opcoes.filter((x) => x.id !== o.id) })}><IconeLixo tamanho={20} /></button>
            </div>
          ))}
          <button type="button" className="texto" onClick={() => mudar({ opcoes: [...g.opcoes, { id: novoId(), nome: '', preco: 0, ativo: true }] })}>Adicionar opção</button>
        </fieldset>
        {rodape}
      </form>
    </Janela>
  );
}
