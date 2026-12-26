"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { formatarDinheiro } from "@/lib/dinheiro";
import { formatarTelefone, normalizarTelefone } from "@/lib/telefone";
import type { BairroPainel, Configuracao, Horarios, Intervalo, Pagamento } from "@/lib/tipos";
import { linkWhatsApp, ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { camposDe, chamar, mensagemDe } from "./chamar";
import { EVENTO_LOJA } from "./ControleLoja";
import { useAlteracoesNaoSalvas } from "./saida";
import {
  Alerta,
  AreaTexto,
  Botao,
  Campo,
  CampoDinheiro,
  Carregando,
  classesBotao,
  Confirmar,
  Dialogo,
  ERRO_DINHEIRO,
  Marcador,
  paraCentavos,
  Selecao,
  textoDinheiro,
  Titulo,
} from "./ui";
import { useCarregar } from "./useCarregar";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const FUSOS = [
  ["America/Sao_Paulo", "Brasília (São Paulo)"],
  ["America/Bahia", "Salvador"],
  ["America/Fortaleza", "Fortaleza"],
  ["America/Recife", "Recife"],
  ["America/Belem", "Belém"],
  ["America/Cuiaba", "Cuiabá"],
  ["America/Campo_Grande", "Campo Grande"],
  ["America/Manaus", "Manaus"],
  ["America/Porto_Velho", "Porto Velho"],
  ["America/Boa_Vista", "Boa Vista"],
  ["America/Rio_Branco", "Rio Branco"],
  ["America/Noronha", "Fernando de Noronha"],
];
const TEMPOS = ["tempoEntregaMin", "tempoEntregaMax", "tempoRetiradaMin", "tempoRetiradaMax"] as const;

type Formulario = Omit<Configuracao, "taxaFixa" | "pedidoMinimo" | (typeof TEMPOS)[number]> & {
  taxaFixa: string;
  pedidoMinimo: string;
} & Record<(typeof TEMPOS)[number], string>;

function paraFormulario(c: Configuracao): Formulario {
  return {
    ...c,
    whatsapp: c.whatsapp ? formatarTelefone(c.whatsapp) : "",
    taxaFixa: textoDinheiro(c.taxaFixa),
    pedidoMinimo: textoDinheiro(c.pedidoMinimo),
    tempoEntregaMin: String(c.tempoEntregaMin),
    tempoEntregaMax: String(c.tempoEntregaMax),
    tempoRetiradaMin: String(c.tempoRetiradaMin),
    tempoRetiradaMax: String(c.tempoRetiradaMax),
  };
}

export function TelaConfiguracoes() {
  const { dados, erro, recarregar } = useCarregar<Configuracao>("/api/painel/configuracao");
  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <div>
        <Titulo>Configurações</Titulo>
        {dados ? <Loja configuracao={dados} /> : <Carregando erro={erro} onTentar={recarregar} />}
      </div>
      {dados && <Bairros porBairro={dados.taxaModo === "bairro"} />}
      <Senha />
    </div>
  );
}

function Loja({ configuracao }: { configuracao: Configuracao }) {
  const [salvo, setSalvo] = useState(() => paraFormulario(configuracao));
  const [form, setForm] = useState(salvo);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const sujo = JSON.stringify(form) !== JSON.stringify(salvo);
  useAlteracoesNaoSalvas(sujo);

  const mudar = (parte: Partial<Formulario>) => {
    setOk(false);
    setForm((f) => ({ ...f, ...parte }));
  };
  const numero = normalizarTelefone(form.whatsapp);

  const mudarDia = (dia: number, intervalos: Intervalo[]) =>
    mudar({ horarios: form.horarios.map((d, i) => (i === dia ? intervalos : d)) as Horarios });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const invalidos: Record<string, string> = {};
    const dinheiro = (campo: "taxaFixa" | "pedidoMinimo") => {
      const valor = paraCentavos(form[campo].trim() || "0");
      if (valor === null) invalidos[campo] = ERRO_DINHEIRO;
      return valor ?? 0;
    };
    const taxaFixa = dinheiro("taxaFixa");
    const pedidoMinimo = dinheiro("pedidoMinimo");
    if (form.whatsapp.trim() && !numero) invalidos.whatsapp = "Informe o número com DDD, por exemplo (11) 91234-5678.";
    setCampos(invalidos);
    if (Object.keys(invalidos).length) return setErro("Confira os campos marcados.");

    setEnviando(true);
    setErro(null);
    try {
      // A pausa é controlada no topo da tela: vale o que está no servidor agora.
      const atual = await chamar<Configuracao>("/api/painel/configuracao");
      const gravada = await chamar<Configuracao>("/api/painel/configuracao", {
        metodo: "PUT",
        corpo: {
          ...form,
          pausada: atual.pausada,
          mensagemPausa: atual.mensagemPausa,
          whatsapp: form.whatsapp.trim(),
          taxaFixa,
          pedidoMinimo,
          ...Object.fromEntries(TEMPOS.map((t) => [t, Number(form[t])])),
        },
      });
      const novo = paraFormulario(gravada);
      setSalvo(novo);
      setForm(novo);
      setOk(true);
      window.dispatchEvent(new Event(EVENTO_LOJA));
    } catch (falha) {
      const recebidos = camposDe(falha);
      setCampos(recebidos);
      const horario = Object.entries(recebidos).find(([c]) => c.startsWith("horarios."));
      setErro(horario ? `${DIAS[Number(horario[0].split(".")[1])]}: ${horario[1]}` : mensagemDe(falha));
    } finally {
      setEnviando(false);
    }
  }

  const tempo = (campo: (typeof TEMPOS)[number], rotulo: string) => (
    <Campo rotulo={rotulo} inputMode="numeric" value={form[campo]} erro={campos[campo]} onChange={(e) => mudar({ [campo]: e.target.value.replace(/\D/g, "") })} />
  );

  return (
    <form onSubmit={salvar} noValidate className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl">Loja</h2>
        <Campo rotulo="Nome" value={form.nome} maxLength={60} erro={campos.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <AreaTexto rotulo="Descrição" value={form.descricao} maxLength={300} erro={campos.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
        <Campo rotulo="WhatsApp que recebe os pedidos" type="tel" inputMode="tel" placeholder="(11) 91234-5678" value={form.whatsapp} erro={campos.whatsapp} onChange={(e) => mudar({ whatsapp: e.target.value })} />
        {!form.whatsapp.trim() && (
          <Alerta>Sem WhatsApp, os pedidos chegam só neste painel e o cliente não consegue mandar mensagem.</Alerta>
        )}
        {numero && (
          <a href={linkWhatsApp(numero, "Teste do site de pedidos")} target="_blank" rel="noopener noreferrer" className={classesBotao()}>
            Testar número
          </a>
        )}
        <Campo rotulo="Endereço da loja" ajuda="Aparece para quem escolhe retirada." value={form.endereco} maxLength={200} erro={campos.endereco} onChange={(e) => mudar({ endereco: e.target.value })} />
        <Selecao rotulo="Fuso horário" value={form.fuso} erro={campos.fuso} onChange={(e) => mudar({ fuso: e.target.value })}>
          {!FUSOS.some(([f]) => f === form.fuso) && <option value={form.fuso}>{form.fuso}</option>}
          {FUSOS.map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </Selecao>
      </section>

      <section>
        <h2 className="text-xl">Horário de funcionamento</h2>
        <p className="text-sm text-polpa/75">
          Para passar da meia-noite, coloque o fechamento menor que a abertura. Ex.: 18:00 às 02:00 fica aberto até as 2
          h do dia seguinte.
        </p>
        <ul className="divide-y divide-polpa/15">
          {form.horarios.map((intervalos, dia) => (
            <li key={dia} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg">{DIAS[dia]}</h3>
                {intervalos.length === 0 && <span className="font-bold text-morango">Fechado</span>}
              </div>
              {intervalos.map((intervalo, i) => (
                <div key={i} className="mt-1 flex items-end gap-2">
                  {(["abre", "fecha"] as const).map((ponta) => (
                    <label key={ponta} className="min-w-0 flex-1 text-sm font-semibold">
                      {ponta === "abre" ? "Abre" : "Fecha"}
                      <input
                        type="time"
                        required
                        aria-label={`${DIAS[dia]}, ${ponta === "abre" ? "abre" : "fecha"}`}
                        className="block min-h-11 w-full rounded-md border border-polpa/35 px-2 text-base"
                        value={intervalo[ponta]}
                        onChange={(e) => mudarDia(dia, intervalos.map((x, j) => (j === i ? { ...x, [ponta]: e.target.value } : x)))}
                      />
                    </label>
                  ))}
                  <Botao variante="discreto" className="!text-morango" aria-label={`Remover intervalo de ${DIAS[dia]}`} onClick={() => mudarDia(dia, intervalos.filter((_, j) => j !== i))}>
                    Remover
                  </Botao>
                </div>
              ))}
              <div className="mt-2 flex flex-wrap gap-2">
                <Botao disabled={intervalos.length >= 4} aria-label={`Adicionar horário em ${DIAS[dia]}`} onClick={() => mudarDia(dia, [...intervalos, { abre: "14:00", fecha: "22:00" }])}>
                  Adicionar horário
                </Botao>
                <Botao variante="discreto" aria-label={`Copiar ${DIAS[dia]} para todos os dias`} onClick={() => mudar({ horarios: form.horarios.map(() => intervalos.map((x) => ({ ...x }))) })}>
                  Copiar para todos os dias
                </Botao>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Entrega e retirada</h2>
        <Marcador rotulo="Aceitar entrega" marcado={form.aceitaEntrega} onMudar={(aceitaEntrega) => mudar({ aceitaEntrega })} />
        <Marcador rotulo="Aceitar retirada no balcão" marcado={form.aceitaRetirada} onMudar={(aceitaRetirada) => mudar({ aceitaRetirada })} />
        <Selecao rotulo="Taxa de entrega" value={form.taxaModo} onChange={(e) => mudar({ taxaModo: e.target.value as Formulario["taxaModo"] })}>
          <option value="fixa">Uma taxa para todos</option>
          <option value="bairro">Por bairro</option>
        </Selecao>
        {form.taxaModo === "fixa" ? (
          <CampoDinheiro rotulo="Valor da taxa (R$)" valor={form.taxaFixa} erro={campos.taxaFixa} onMudar={(taxaFixa) => mudar({ taxaFixa })} />
        ) : (
          <p className="text-sm">As taxas são cadastradas em Bairros, logo abaixo. Salve esta escolha.</p>
        )}
        <CampoDinheiro rotulo="Pedido mínimo em itens (R$)" ajuda="Use 0 para não exigir mínimo." valor={form.pedidoMinimo} erro={campos.pedidoMinimo} onMudar={(pedidoMinimo) => mudar({ pedidoMinimo })} />
        <div className="grid grid-cols-2 items-end gap-2">
          {tempo("tempoEntregaMin", "Entrega: de (min)")}
          {tempo("tempoEntregaMax", "Entrega: até (min)")}
          {tempo("tempoRetiradaMin", "Retirada: de (min)")}
          {tempo("tempoRetiradaMax", "Retirada: até (min)")}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Pagamentos</h2>
        <div>
          {(Object.keys(ROTULOS_PAGAMENTO) as Pagamento[]).map((p) => (
            <Marcador key={p} rotulo={ROTULOS_PAGAMENTO[p]} marcado={form.pagamentos[p]} onMudar={(v) => mudar({ pagamentos: { ...form.pagamentos, [p]: v } })} />
          ))}
        </div>
        <Campo rotulo="Chave Pix" ajuda="Com a chave, o cliente vê o QR e o copia e cola. Confira o recebimento no banco." value={form.pixChave} erro={campos.pixChave} onChange={(e) => mudar({ pixChave: e.target.value })} />
        <Campo rotulo="Nome de quem recebe o Pix" value={form.pixNome} maxLength={60} erro={campos.pixNome} onChange={(e) => mudar({ pixNome: e.target.value })} />
        <Campo rotulo="Cidade" value={form.pixCidade} maxLength={60} erro={campos.pixCidade} onChange={(e) => mudar({ pixCidade: e.target.value })} />
      </section>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 -mx-3 space-y-2 border-t border-polpa/15 bg-branco px-3 py-3 lg:bottom-0">
        {erro && <Alerta>{erro}</Alerta>}
        {ok && <Alerta tom="ok">Configurações salvas.</Alerta>}
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">{sujo ? "Alterações não salvas" : ""}</span>
          <Botao type="submit" variante="principal" disabled={enviando}>
            {enviando ? "Salvando..." : "Salvar configurações"}
          </Botao>
        </div>
      </div>
    </form>
  );
}

function Bairros({ porBairro }: { porBairro: boolean }) {
  const { dados, erro, recarregar } = useCarregar<{ bairros: BairroPainel[] }>("/api/painel/bairros");
  const [editando, setEditando] = useState<BairroPainel | "novo" | null>(null);

  return (
    <section>
      <h2 className="text-xl">Bairros</h2>
      <p className="mb-2 text-sm text-polpa/75">
        {porBairro
          ? "Só os bairros ativos aparecem para o cliente."
          : "Usados quando a taxa de entrega está por bairro."}
      </p>
      {!dados ? (
        <Carregando erro={erro} onTentar={recarregar} />
      ) : (
        <>
          {porBairro && !dados.bairros.some((b) => b.ativo) && (
            <Alerta>Cadastre ao menos um bairro, senão ninguém consegue pedir entrega.</Alerta>
          )}
          <ul className="divide-y divide-polpa/15">
            {dados.bairros.map((b) => (
              <li key={b.id} className="flex items-center gap-3 py-1">
                <span className="min-w-0 flex-1 break-words">
                  {b.nome}
                  {!b.ativo && <span className="ml-2 text-sm font-bold text-morango">Inativo</span>}
                </span>
                <span className="font-semibold">{formatarDinheiro(b.taxa)}</span>
                <Botao variante="discreto" aria-label={`Editar bairro ${b.nome}`} onClick={() => setEditando(b)}>
                  Editar
                </Botao>
              </li>
            ))}
          </ul>
          <Botao className="mt-2" onClick={() => setEditando("novo")}>
            Novo bairro
          </Botao>
        </>
      )}
      {editando && (
        <EditorBairro
          bairro={editando === "novo" ? null : editando}
          onFechar={() => setEditando(null)}
          onSalvo={() => {
            setEditando(null);
            recarregar();
          }}
        />
      )}
    </section>
  );
}

function EditorBairro({ bairro, onFechar, onSalvo }: { bairro: BairroPainel | null; onFechar: () => void; onSalvo: () => void }) {
  const [nome, setNome] = useState(bairro?.nome ?? "");
  const [taxa, setTaxa] = useState(bairro ? textoDinheiro(bairro.taxa) : "");
  const [ativo, setAtivo] = useState(bairro?.ativo ?? true);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [excluir, setExcluir] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const valor = paraCentavos(taxa);
    if (valor === null) return setCampos({ taxa: ERRO_DINHEIRO });
    try {
      await chamar(bairro ? `/api/painel/bairros/${bairro.id}` : "/api/painel/bairros", {
        metodo: bairro ? "PUT" : "POST",
        corpo: { nome, taxa: valor, ativo },
      });
      onSalvo();
    } catch (falha) {
      setCampos(camposDe(falha));
      setErro(mensagemDe(falha));
    }
  }

  return (
    <>
      <Dialogo
        titulo={bairro ? "Editar bairro" : "Novo bairro"}
        onFechar={onFechar}
        rodape={
          <>
            {bairro && (
              <Botao variante="perigo" className="mr-auto" onClick={() => setExcluir(true)}>
                Excluir
              </Botao>
            )}
            <Botao type="submit" form="form-bairro" variante="principal">
              Salvar bairro
            </Botao>
          </>
        }
      >
        <form id="form-bairro" onSubmit={salvar} noValidate className="space-y-3">
          <Campo rotulo="Bairro" value={nome} maxLength={80} erro={campos.nome} onChange={(e) => setNome(e.target.value)} />
          <CampoDinheiro rotulo="Taxa de entrega (R$)" valor={taxa} erro={campos.taxa} onMudar={setTaxa} />
          <Marcador rotulo="Entregamos neste bairro" marcado={ativo} onMudar={setAtivo} />
          {erro && <Alerta>{erro}</Alerta>}
        </form>
      </Dialogo>
      {excluir && (
        <Confirmar
          titulo="Excluir bairro?"
          texto={`"${bairro?.nome}" deixa de aparecer para os clientes.`}
          acao="Excluir"
          onFechar={() => setExcluir(false)}
          onConfirmar={async () => {
            try {
              await chamar(`/api/painel/bairros/${bairro!.id}`, { metodo: "DELETE" });
              onSalvo();
            } catch (falha) {
              setErro(mensagemDe(falha));
            }
          }}
        />
      )}
    </>
  );
}

function Senha() {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [repetida, setRepetida] = useState("");
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function trocar(e: React.FormEvent) {
    e.preventDefault();
    setOk(false);
    setErro(null);
    if (nova !== repetida) return setCampos({ repetida: "As senhas não são iguais." });
    setCampos({});
    setEnviando(true);
    try {
      await chamar("/api/painel/senha", { corpo: { senhaAtual: atual, novaSenha: nova } });
      setAtual("");
      setNova("");
      setRepetida("");
      setOk(true);
    } catch (falha) {
      setCampos(camposDe(falha));
      setErro(mensagemDe(falha));
    } finally {
      setEnviando(false);
    }
  }

  async function sair() {
    await api("/api/painel/sair", { metodo: "POST", corpo: {} }).catch(() => undefined);
    // Recarrega a página inteira de propósito: a sessão mudou.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/painel/entrar");
  }

  return (
    <section className="space-y-3 border-t-2 border-polpa pt-4">
      <h2 className="text-xl">Trocar senha</h2>
      <form onSubmit={trocar} noValidate className="space-y-3">
        <Campo rotulo="Senha atual" type="password" autoComplete="current-password" value={atual} erro={campos.senhaAtual} onChange={(e) => setAtual(e.target.value)} />
        <Campo rotulo="Nova senha" type="password" autoComplete="new-password" ajuda="Pelo menos 8 caracteres." value={nova} erro={campos.novaSenha} onChange={(e) => setNova(e.target.value)} />
        <Campo rotulo="Repita a nova senha" type="password" autoComplete="new-password" value={repetida} erro={campos.repetida} onChange={(e) => setRepetida(e.target.value)} />
        {erro && <Alerta>{erro}</Alerta>}
        {ok && <Alerta tom="ok">Senha trocada. Os outros aparelhos precisam entrar de novo.</Alerta>}
        <Botao type="submit" variante="marca" disabled={enviando}>
          Trocar senha
        </Botao>
      </form>
      <div className="pt-4">
        <Botao onClick={sair}>Sair do painel</Botao>
      </div>
    </section>
  );
}
