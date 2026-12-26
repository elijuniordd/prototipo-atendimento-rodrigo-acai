import { useState } from 'react';
import { DIAS } from '@/loja.js';
import { PAGAMENTOS } from '@/pedido.js';
import { put } from '../api.js';
import { IconeLixo } from '../componentes/Icones.jsx';
import { Campo, CampoDinheiro, CampoTelefone, Erro, Interruptor } from '../componentes/Pecas.jsx';

const FUSOS = {
  'America/Sao_Paulo': 'Brasília', 'America/Manaus': 'Amazonas, Rondônia e Roraima',
  'America/Cuiaba': 'Mato Grosso e Mato Grosso do Sul', 'America/Rio_Branco': 'Acre', 'America/Noronha': 'Fernando de Noronha',
};

export default function EditarLoja({ cardapio, recarregar, avisar }) {
  const [l, setL] = useState(cardapio.loja);
  const [erro, setErro] = useState('');
  const mudar = (d) => setL((x) => ({ ...x, ...d }));
  const mudarDia = (i, d) => mudar({ horarios: l.horarios.map((h, j) => (j === i ? { ...h, ...d } : h)) });
  const mudarBairro = (i, d) => mudar({ bairros: l.bairros.map((b, j) => (j === i ? { ...b, ...d } : b)) });

  const salvar = async (e) => {
    e.preventDefault();
    setErro('');
    try { setL(await put('/painel/loja', l)); await recarregar(); avisar('Loja salva'); } catch (f) { setErro(f.message); }
  };
  return (
    <>
      <h1>Loja</h1>
      <form className="formulario" onSubmit={salvar}>
        <CampoTelefone rotulo="WhatsApp que recebe os pedidos" dica="Com DDD. É para esse número que o cliente envia o pedido." valor={l.whatsapp} aoMudar={(whatsapp) => mudar({ whatsapp })} />
        <Campo rotulo="Nome da loja" required maxLength="60" value={l.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <Campo rotulo="Frase de apresentação" maxLength="160" value={l.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
        <Campo rotulo="Endereço da loja" maxLength="200" value={l.endereco} onChange={(e) => mudar({ endereco: e.target.value })} />

        <fieldset className="editor-linhas">
          <legend>Horário de funcionamento</legend>
          {l.horarios.map((h, i) => (
            <div key={DIAS[i]} className="linha-dia">
              <Interruptor ligado={h.aberto} aoMudar={(aberto) => mudarDia(i, { aberto })}>{DIAS[i]}</Interruptor>
              {h.aberto ? (
                <span>
                  <input type="time" required aria-label={`${DIAS[i]} abre às`} value={h.abre} onChange={(e) => mudarDia(i, { abre: e.target.value })} />
                  {' às '}
                  <input type="time" required aria-label={`${DIAS[i]} fecha às`} value={h.fecha} onChange={(e) => mudarDia(i, { fecha: e.target.value })} />
                </span>
              ) : <span>Fechado</span>}
            </div>
          ))}
          <p className="miudo">Se fechar depois da meia-noite, coloque a hora normal. Ex.: 18:00 às 01:00.</p>
          <Campo rotulo="Horário local">
            {(id) => <select id={id} value={l.fuso} onChange={(e) => mudar({ fuso: e.target.value })}>{Object.entries(FUSOS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>}
          </Campo>
        </fieldset>

        <fieldset className="editor-linhas">
          <legend>Entrega e retirada</legend>
          <Interruptor ligado={l.entrega} aoMudar={(entrega) => mudar({ entrega })}>Fazer entrega</Interruptor>
          {l.entrega && (
            <>
              <Campo rotulo="Tempo de entrega" maxLength="30" value={l.tempoEntrega} onChange={(e) => mudar({ tempoEntrega: e.target.value })} />
              <CampoDinheiro rotulo="Pedido mínimo para entrega (R$)" valor={l.pedidoMinimo} aoMudar={(pedidoMinimo) => mudar({ pedidoMinimo })} />
              <CampoDinheiro rotulo="Entrega grátis a partir de (R$)" dica="0,00 deixa desligado." valor={l.freteGratisAcima} aoMudar={(freteGratisAcima) => mudar({ freteGratisAcima })} />
              <h3>Taxa por bairro</h3>
              {l.bairros.map((b, i) => (
                <div key={i} className="linha-bairro">
                  <Campo rotulo="Bairro" required value={b.nome} onChange={(e) => mudarBairro(i, { nome: e.target.value })} />
                  <CampoDinheiro rotulo="Taxa (R$)" valor={b.taxa} aoMudar={(taxa) => mudarBairro(i, { taxa })} />
                  <button type="button" className="redondo" aria-label={`Remover bairro ${b.nome}`} onClick={() => mudar({ bairros: l.bairros.filter((_, j) => j !== i) })}><IconeLixo tamanho={20} /></button>
                </div>
              ))}
              <button type="button" className="texto" onClick={() => mudar({ bairros: [...l.bairros, { nome: '', taxa: l.taxaPadrao }] })}>Adicionar bairro</button>
              <Interruptor ligado={l.atendeOutrosBairros} aoMudar={(atendeOutrosBairros) => mudar({ atendeOutrosBairros })}>Entregar também em bairros fora da lista</Interruptor>
              {l.atendeOutrosBairros && <CampoDinheiro rotulo="Taxa dos outros bairros (R$)" valor={l.taxaPadrao} aoMudar={(taxaPadrao) => mudar({ taxaPadrao })} />}
            </>
          )}
          <Interruptor ligado={l.retirada} aoMudar={(retirada) => mudar({ retirada })}>Permitir retirada na loja</Interruptor>
          {l.retirada && <Campo rotulo="Tempo para retirada" maxLength="30" value={l.tempoRetirada} onChange={(e) => mudar({ tempoRetirada: e.target.value })} />}
        </fieldset>

        <fieldset className="editor-linhas">
          <legend>Formas de pagamento</legend>
          {Object.entries(PAGAMENTOS).map(([v, n]) => (
            <Interruptor key={v} ligado={l.pagamentos.includes(v)} aoMudar={(liga) => mudar({ pagamentos: Object.keys(PAGAMENTOS).filter((x) => (x === v ? liga : l.pagamentos.includes(x))) })}>{n}</Interruptor>
          ))}
          {l.pagamentos.includes('pix') && <Campo rotulo="Chave Pix" dica="Fica visível no site. O cliente copia e paga pelo banco dele." maxLength="100" value={l.chavePix} onChange={(e) => mudar({ chavePix: e.target.value })} />}
        </fieldset>
        <Erro>{erro}</Erro>
        <button className="botao fixo">Salvar loja</button>
      </form>
      <TrocarSenha avisar={avisar} />
    </>
  );
}

function TrocarSenha({ avisar }) {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [erro, setErro] = useState('');
  const salvar = async (e) => {
    e.preventDefault();
    try { await put('/painel/senha', { atual, nova }); setAtual(''); setNova(''); setErro(''); avisar('Senha trocada'); } catch (f) { setErro(f.message); }
  };
  return (
    <form className="formulario" onSubmit={salvar}>
      <h2>Senha do painel</h2>
      <Campo rotulo="Senha atual" type="password" autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} />
      <Campo rotulo="Nova senha" dica="Pelo menos 8 caracteres. Os outros aparelhos precisam entrar de novo." type="password" autoComplete="new-password" minLength="8" required value={nova} onChange={(e) => setNova(e.target.value)} />
      <Erro>{erro}</Erro>
      <button className="botao claro">Trocar senha</button>
    </form>
  );
}
