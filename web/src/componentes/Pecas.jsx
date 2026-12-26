import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { mascararTelefone } from '@/formato.js';
import { IconeVoltar } from './Icones.jsx';

export function Topo({ titulo, voltarPara }) {
  const ir = useNavigate();
  const voltar = () => (window.history.state?.idx > 0 ? ir(-1) : ir(voltarPara ?? '/', { replace: true }));
  return (
    <header className="topo">
      <button type="button" className="redondo" onClick={voltar} aria-label="Voltar"><IconeVoltar /></button>
      <h1>{titulo}</h1>
    </header>
  );
}

export function Campo({ rotulo, dica, children, ...resto }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {children ? children(id) : <input id={id} aria-describedby={dica ? `${id}d` : undefined} {...resto} />}
      {dica && <small id={`${id}d`}>{dica}</small>}
    </div>
  );
}

export function CampoTelefone({ valor, aoMudar, rotulo = 'Telefone com DDD', ...resto }) {
  return (
    <Campo rotulo={rotulo} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(00) 90000-0000"
      value={mascararTelefone(valor)} onChange={(e) => aoMudar(e.target.value)} {...resto} />
  );
}

const paraTexto = (centavos) => (centavos == null ? '' : (centavos / 100).toFixed(2).replace('.', ','));

/** Digita como em maquininha: 1500 vira 15,00. O valor é sempre em centavos. */
export function CampoDinheiro({ valor, aoMudar, ...resto }) {
  return (
    <Campo inputMode="numeric" value={paraTexto(valor)} placeholder="0,00"
      onChange={(e) => aoMudar(Number(e.target.value.replace(/\D/g, '').slice(0, 8)))} {...resto} />
  );
}

export function Quantidade({ valor, aoMudar, minimo = 1 }) {
  return (
    <div className="quantidade">
      <button type="button" onClick={() => aoMudar(valor - 1)} disabled={valor <= minimo} aria-label="Diminuir">−</button>
      <output aria-label="Quantidade">{valor}</output>
      <button type="button" onClick={() => aoMudar(valor + 1)} disabled={valor >= 50} aria-label="Aumentar">+</button>
    </div>
  );
}

export function Interruptor({ ligado, aoMudar, children, ...resto }) {
  return (
    <label className="interruptor">
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} {...resto} />
      <i aria-hidden="true" /><span>{children}</span>
    </label>
  );
}

export function CamposEndereco({ valor, aoMudar, bairros = [], outros = true }) {
  const mudar = (campo) => (e) => aoMudar({ ...valor, [campo]: e.target.value });
  const conhecido = bairros.some((b) => b.nome === valor.bairro);
  const [livre, setLivre] = useState(!!valor.bairro && !conhecido);
  return (
    <>
      <div className="lado-a-lado largo-estreito">
        <Campo rotulo="Rua" required autoComplete="address-line1" value={valor.rua ?? ''} onChange={mudar('rua')} />
        <Campo rotulo="Número" required value={valor.numero ?? ''} onChange={mudar('numero')} />
      </div>
      {bairros.length > 0 && (
        <Campo rotulo="Bairro">
          {(id) => (
            <select id={id} required value={livre ? '*' : valor.bairro ?? ''}
              onChange={(e) => { const o = e.target.value === '*'; setLivre(o); aoMudar({ ...valor, bairro: o ? '' : e.target.value }); }}>
              <option value="" disabled>Escolha o bairro</option>
              {bairros.map((b) => <option key={b.nome}>{b.nome}</option>)}
              {(outros || livre) && <option value="*">Outro bairro</option>}
            </select>
          )}
        </Campo>
      )}
      {(livre || !bairros.length) && (
        <Campo rotulo={bairros.length ? 'Nome do bairro' : 'Bairro'} required value={valor.bairro ?? ''} onChange={mudar('bairro')} />
      )}
      <Campo rotulo="Complemento (opcional)" placeholder="Apto, bloco, casa dos fundos" value={valor.complemento ?? ''} onChange={mudar('complemento')} />
      <Campo rotulo="Ponto de referência (opcional)" value={valor.referencia ?? ''} onChange={mudar('referencia')} />
    </>
  );
}

export function Janela({ titulo, aoFechar, children, larga }) {
  const ref = useRef();
  const idTitulo = useId();
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className={larga ? 'janela larga' : 'janela'} aria-labelledby={idTitulo}
      onCancel={(e) => { e.preventDefault(); aoFechar(); }}>
      <header>
        <h2 id={idTitulo}>{titulo}</h2>
        <button type="button" className="texto" onClick={aoFechar}>Fechar</button>
      </header>
      {children}
    </dialog>
  );
}

export const Erro = ({ children }) => (children ? <p className="erro" role="alert">{children}</p> : null);

export function Vazio({ titulo, children }) {
  return <div className="vazio"><h2>{titulo}</h2>{children}</div>;
}

export const Carregando = () => <div className="carregando" role="status">Carregando…</div>;
