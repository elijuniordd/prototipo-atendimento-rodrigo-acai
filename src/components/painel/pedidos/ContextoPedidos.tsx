"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Configuracao, PedidoPainel, PedidosDoDia, StatusPedido } from "@/lib/tipos";
import { chamar, mensagemDe } from "../chamar";
import { destravarSom, somLiberado, tocarAviso } from "../som";

const CHAVE_SOM = "painel:som";
const CHAVE_VISTOS = "painel:vistos";
/** Depois de uma troca, novos toques são ignorados por um instante: a lista se mexe sob o dedo. */
const PAUSA_APOS_TROCA = 800;

export interface AvisoTroca {
  pedido: PedidoPainel;
  anterior: StatusPedido;
}

interface Valor {
  dia: string | null;
  pedidos: PedidoPainel[] | null;
  erro: string | null;
  /** Falhou a última consulta; `atualizadoEm` diz desde quando a lista está parada. */
  semConexao: boolean;
  atualizadoEm: number | null;
  agora: number;
  fuso: string;
  nomeLoja: string;
  novos: Set<number>;
  marcarVisto: (id: number) => void;
  somLigado: boolean;
  somBloqueado: boolean;
  alternarSom: () => void;
  recarregar: () => Promise<void>;
  ocupado: number | null;
  mudarStatus: (pedido: PedidoPainel, status: StatusPedido, motivo?: string) => Promise<PedidoPainel | null>;
  aviso: AvisoTroca | null;
  falha: string | null;
  fecharAvisos: () => void;
}

const Contexto = createContext<Valor | null>(null);

export function usePedidos(): Valor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("usePedidos fora do ProvedorPedidos");
  return valor;
}

const lerGuardado = <T,>(chave: string, padrao: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(chave) ?? "null") as T | null) ?? padrao;
  } catch {
    return padrao;
  }
};

export function ProvedorPedidos({ children }: { children: ReactNode }) {
  const [dados, setDados] = useState<PedidosDoDia | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [atualizadoEm, setAtualizadoEm] = useState<number | null>(null);
  const [agora, setAgora] = useState(0);
  const [loja, setLoja] = useState<{ fuso: string; nome: string }>({ fuso: "America/Sao_Paulo", nome: "" });
  const [vistos, setVistos] = useState<number[]>([]);
  const [somLigado, setSomLigado] = useState(true);
  const [somBloqueado, setSomBloqueado] = useState(false);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [aviso, setAviso] = useState<AvisoTroca | null>(null);
  const [falha, setFalha] = useState<string | null>(null);

  const vistosRef = useRef<number[]>([]);
  const somRef = useRef(true);
  const pedidosRef = useRef<PedidoPainel[]>([]);
  const ultimoToque = useRef(0);
  const conhecidos = useRef(new Set<number>());
  const emAndamento = useRef(false);
  const emTroca = useRef(false);
  const geracao = useRef(0);

  const avisarSeHouverNovo = useCallback(() => {
    const pendentes = pedidosRef.current.filter((p) => p.status === "recebido" && !vistosRef.current.includes(p.id));
    const chegou = pendentes.some((p) => !conhecidos.current.has(p.id));
    pendentes.forEach((p) => conhecidos.current.add(p.id));
    if (!somRef.current) return setSomBloqueado(false);
    setSomBloqueado(!somLiberado());
    if (pendentes.length && (chegou || Date.now() - ultimoToque.current > 8000)) {
      ultimoToque.current = Date.now();
      tocarAviso();
    }
  }, []);

  const aplicar = useCallback(
    (novos: PedidosDoDia) => {
      pedidosRef.current = novos.pedidos;
      setDados(novos);
      setAtualizadoEm(Date.now());
      setAgora(Date.now());
      setErro(null);
      setSemConexao(false);
      avisarSeHouverNovo();
    },
    [avisarSeHouverNovo],
  );

  const consultar = useCallback(
    async (forcar = false) => {
      if (emAndamento.current && !forcar) return;
      emAndamento.current = true;
      const minha = ++geracao.current;
      try {
        const resposta = await chamar<PedidosDoDia>("/api/painel/pedidos", { sinal: AbortSignal.timeout(10_000) });
        // Uma resposta antiga não pode desfazer na tela uma troca feita depois dela.
        if (minha === geracao.current) aplicar(resposta);
      } catch (e) {
        if (minha !== geracao.current) return;
        setSemConexao(true);
        setAgora(Date.now());
        setErro(mensagemDe(e));
      } finally {
        if (minha === geracao.current) emAndamento.current = false;
      }
    },
    [aplicar],
  );

  useEffect(() => {
    vistosRef.current = lerGuardado<number[]>(CHAVE_VISTOS, []);
    somRef.current = lerGuardado(CHAVE_SOM, true);
    // Preferências só existem no navegador: são lidas depois da hidratação.
    setVistos(vistosRef.current);
    setSomLigado(somRef.current);
    if (somRef.current) void destravarSom().then((ok) => setSomBloqueado(!ok));

    const buscarLoja = () =>
      chamar<Configuracao>("/api/painel/configuracao")
        .then((c) => setLoja({ fuso: c.fuso, nome: c.nome }))
        .catch(() => undefined);
    void buscarLoja();
    void consultar();

    let worker: Worker | null = null;
    let reserva: number | null = null;
    const usarReserva = () => {
      reserva ??= window.setInterval(() => void consultar(), 5000);
    };
    try {
      worker = new Worker(new URL("../relogio.worker.ts", import.meta.url));
      worker.onmessage = () => void consultar();
      worker.onerror = usarReserva;
    } catch {
      usarReserva();
    }

    const voltou = () => {
      if (document.visibilityState === "visible") void consultar(true);
    };
    const caiu = () => setSemConexao(true);
    const tocou = () => {
      if (somRef.current && !somLiberado()) void destravarSom().then((ok) => setSomBloqueado(!ok));
    };
    document.addEventListener("visibilitychange", voltou);
    window.addEventListener("online", voltou);
    window.addEventListener("offline", caiu);
    document.addEventListener("pointerdown", tocou);
    document.addEventListener("keydown", tocou);
    return () => {
      worker?.terminate();
      if (reserva !== null) clearInterval(reserva);
      document.removeEventListener("visibilitychange", voltou);
      window.removeEventListener("online", voltou);
      window.removeEventListener("offline", caiu);
      document.removeEventListener("pointerdown", tocou);
      document.removeEventListener("keydown", tocou);
    };
  }, [consultar]);

  // Mantém a tela acesa no balcão, quando o aparelho permite.
  useEffect(() => {
    let trava: WakeLockSentinel | null = null;
    let encerrado = false;
    const pedir = async () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      try {
        const nova = await navigator.wakeLock.request("screen");
        if (encerrado) await nova.release();
        else trava = nova;
      } catch {
        // Bateria fraca ou permissão negada: segue sem a trava.
      }
    };
    void pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      encerrado = true;
      document.removeEventListener("visibilitychange", pedir);
      void trava?.release();
    };
  }, []);

  const marcarVisto = useCallback((id: number) => {
    if (vistosRef.current.includes(id)) return;
    vistosRef.current = [...vistosRef.current, id].slice(-500);
    localStorage.setItem(CHAVE_VISTOS, JSON.stringify(vistosRef.current));
    setVistos(vistosRef.current);
  }, []);

  const alternarSom = useCallback(() => {
    // Ligado porém bloqueado pelo navegador: o toque libera, sem desligar.
    const ligar = !somRef.current || !somLiberado();
    somRef.current = ligar;
    setSomLigado(ligar);
    localStorage.setItem(CHAVE_SOM, JSON.stringify(ligar));
    if (!ligar) return setSomBloqueado(false);
    void destravarSom().then((ok) => {
      setSomBloqueado(!ok);
      ultimoToque.current = Date.now();
      if (ok) tocarAviso();
    });
  }, []);

  const mudarStatus = useCallback(
    async (pedido: PedidoPainel, status: StatusPedido, motivo?: string) => {
      if (emTroca.current) return null;
      emTroca.current = true;
      setOcupado(pedido.id);
      setFalha(null);
      marcarVisto(pedido.id);
      try {
        const novo = await chamar<PedidoPainel>(`/api/painel/pedidos/${pedido.id}`, {
          metodo: "PATCH",
          corpo: { statusAtual: pedido.status, status, motivo },
        });
        geracao.current++;
        emAndamento.current = false;
        pedidosRef.current = pedidosRef.current.map((p) => (p.id === novo.id ? novo : p));
        setDados((d) => d && { ...d, pedidos: pedidosRef.current });
        setAviso({ pedido: novo, anterior: pedido.status });
        return novo;
      } catch (e) {
        setAviso(null);
        setFalha(`Pedido #${pedido.numero}: ${mensagemDe(e)} A lista foi atualizada.`);
        await consultar(true);
        return null;
      } finally {
        setOcupado(null);
        // Um segundo toque sem querer é ignorado enquanto os cartões se reacomodam.
        setTimeout(() => (emTroca.current = false), PAUSA_APOS_TROCA);
      }
    },
    [consultar, marcarVisto],
  );

  const pedidos = dados?.pedidos ?? null;
  const novos = new Set(pedidos?.filter((p) => p.status === "recebido" && !vistos.includes(p.id)).map((p) => p.id));

  return (
    <Contexto.Provider
      value={{
        dia: dados?.dia ?? null,
        pedidos,
        erro,
        semConexao,
        atualizadoEm,
        agora,
        fuso: loja.fuso,
        nomeLoja: loja.nome,
        novos,
        marcarVisto,
        somLigado,
        somBloqueado,
        alternarSom,
        recarregar: () => consultar(true),
        ocupado,
        mudarStatus,
        aviso,
        falha,
        fecharAvisos: () => {
          setAviso(null);
          setFalha(null);
        },
      }}
    >
      {children}
    </Contexto.Provider>
  );
}
