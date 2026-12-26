import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErroPedido, montarItem } from '@/pedido.js';
import { api } from './api.js';
import { useAtualizacao } from './util.js';

const Contexto = createContext(null);
export const useApp = () => use(Contexto);

const CHAVE = 'rodrigo-acai:sacola';
const lerSacola = () => {
  try {
    const linhas = JSON.parse(localStorage.getItem(CHAVE));
    return Array.isArray(linhas) ? linhas : [];
  } catch { return []; }
};

export function Provedor({ children }) {
  const [cardapio, setCardapio] = useState(null);
  const [erro, setErro] = useState(null);
  const [cliente, setCliente] = useState(undefined); // undefined = ainda carregando
  const [linhas, setLinhas] = useState(lerSacola);
  const [aviso, setAviso] = useState(null);
  const relogio = useRef();

  const recarregar = useCallback(async () => {
    try { setCardapio(await api('/cardapio')); setErro(null); } catch (e) { setErro(e.message); }
  }, []);
  useAtualizacao(recarregar, 60_000);

  const [erroCliente, setErroCliente] = useState(0);
  useEffect(() => {
    let vivo = true;
    let r;
    api('/cliente').then((c) => vivo && setCliente(c)).catch(() => { r = setTimeout(() => setErroCliente((n) => n + 1), 4000); });
    return () => { vivo = false; clearTimeout(r); };
  }, [erroCliente]);

  useEffect(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(linhas)); } catch { /* navegação privada */ }
  }, [linhas]);

  const avisar = useCallback((texto) => {
    clearTimeout(relogio.current);
    setAviso(texto);
    relogio.current = setTimeout(() => setAviso(null), 2500);
  }, []);

  const sacola = useMemo(() => {
    const itens = cardapio ? linhas.map((linha) => {
      try { return { linha, item: montarItem(cardapio, linha) }; } catch (e) {
        if (!(e instanceof ErroPedido)) throw e;
        const nome = cardapio.produtos.find((p) => p.id === linha.produtoId)?.nome ?? 'Produto';
        return { linha, nome, problema: e.message };
      }
    }) : [];
    return {
      linhas, itens,
      quantidade: linhas.reduce((s, l) => s + l.quantidade, 0),
      subtotal: itens.reduce((s, i) => s + (i.item?.total ?? 0), 0),
      comProblema: itens.some((i) => i.problema),
      somar: (novas) => setLinhas((l) => [...l, ...novas.map((n) => ({ ...n, uid: crypto.randomUUID?.() ?? String(Math.random()) }))]),
      trocar: (uid, dados) => setLinhas((l) => l.map((x) => (x.uid === uid ? { ...x, ...dados } : x))),
      tirar: (uid) => setLinhas((l) => l.filter((x) => x.uid !== uid)),
      esvaziar: () => setLinhas([]),
    };
  }, [cardapio, linhas]);

  const valor = { cardapio, erro, recarregar, cliente, setCliente, sacola, avisar };
  return (
    <Contexto value={valor}>
      {children}
      <div className="aviso" role="status" aria-live="polite">{aviso && <span>{aviso}</span>}</div>
    </Contexto>
  );
}
