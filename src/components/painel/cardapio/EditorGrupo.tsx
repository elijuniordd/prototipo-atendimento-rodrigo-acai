"use client";

import { useState } from "react";
import type { DadosGrupo, Grupo, TipoGrupo } from "@/lib/tipos";
import { camposDe, chamar, mensagemDe } from "../chamar";
import { useAlteracoesNaoSalvas } from "../saida";
import {
  Alerta,
  Botao,
  Campo,
  CampoDinheiro,
  Confirmar,
  Dialogo,
  ERRO_DINHEIRO,
  Marcador,
  paraCentavos,
  Selecao,
  textoDinheiro,
} from "../ui";
import { mover, Ordem } from "./Ordem";

interface LinhaOpcao {
  chave: string;
  id?: number;
  nome: string;
  preco: string;
  cor: string;
  disponivel: boolean;
}

export function EditorGrupo({
  grupo,
  proximaOrdem,
  onFechar,
  onSalvo,
}: {
  grupo: Grupo | null;
  proximaOrdem: number;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [inicial] = useState(() => ({
    nome: grupo?.nome ?? "",
    tipo: (grupo?.tipo ?? "complemento") as TipoGrupo,
    minimo: String(grupo?.minimo ?? 0),
    maximo: String(grupo?.maximo ?? 5),
    maxPorOpcao: String(grupo?.maxPorOpcao ?? 2),
    opcoes: (grupo?.opcoes ?? []).map((o) => ({
      chave: String(o.id),
      id: o.id as number | undefined,
      nome: o.nome,
      preco: textoDinheiro(o.preco),
      cor: o.cor,
      disponivel: o.disponivel,
    })) as LinhaOpcao[],
  }));
  const [form, setForm] = useState(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState<"excluir" | "descartar" | null>(null);
  const sujo = JSON.stringify(form) !== JSON.stringify(inicial);
  useAlteracoesNaoSalvas(sujo);

  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const mudarOpcao = (chave: string, parte: Partial<LinhaOpcao>) =>
    setForm((f) => ({ ...f, opcoes: f.opcoes.map((o) => (o.chave === chave ? { ...o, ...parte } : o)) }));

  async function salvar() {
    const invalidos: Record<string, string> = {};
    const opcoes = form.opcoes.map((o, i) => {
      const preco = paraCentavos(o.preco.trim() || "0");
      if (preco === null) invalidos[`opcoes.${i}.preco`] = ERRO_DINHEIRO;
      return { id: o.id, nome: o.nome, preco: preco ?? 0, cor: o.cor, disponivel: o.disponivel };
    });
    setCampos(invalidos);
    if (Object.keys(invalidos).length) return setErro("Confira os campos marcados.");
    const dados: DadosGrupo = {
      nome: form.nome,
      tipo: form.tipo,
      minimo: Number(form.minimo),
      maximo: Number(form.maximo),
      maxPorOpcao: Number(form.maxPorOpcao),
      ordem: grupo?.ordem ?? proximaOrdem,
      opcoes,
    };
    setEnviando(true);
    setErro(null);
    try {
      await chamar(grupo ? `/api/painel/grupos/${grupo.id}` : "/api/painel/grupos", {
        metodo: grupo ? "PUT" : "POST",
        corpo: dados,
      });
      onSalvo();
    } catch (falha) {
      setCampos(camposDe(falha));
      setErro(camposDe(falha).opcoes ?? mensagemDe(falha));
      setEnviando(false);
    }
  }

  const inteiro = (campo: "minimo" | "maximo" | "maxPorOpcao", rotulo: string) => (
    <Campo
      rotulo={rotulo}
      inputMode="numeric"
      value={form[campo]}
      erro={campos[campo]}
      onChange={(e) => mudar({ [campo]: e.target.value.replace(/\D/g, "") })}
    />
  );

  return (
    <>
      <Dialogo
        largo
        titulo={grupo ? "Editar grupo" : "Novo grupo"}
        onFechar={() => (sujo ? setConfirmar("descartar") : onFechar())}
        rodape={
          <>
            {grupo && (
              <Botao variante="perigo" className="mr-auto" onClick={() => setConfirmar("excluir")}>
                Excluir grupo
              </Botao>
            )}
            <Botao variante="principal" disabled={enviando} onClick={salvar}>
              {enviando ? "Salvando..." : "Salvar grupo"}
            </Botao>
          </>
        }
      >
        <div className="space-y-3">
          <Campo rotulo="Nome do grupo" value={form.nome} maxLength={60} erro={campos.nome} onChange={(e) => mudar({ nome: e.target.value })} />
          <Selecao
            rotulo="Tipo"
            value={form.tipo}
            ajuda={
              form.tipo === "complemento"
                ? "Os complementos inclusos no tamanho saem deste tipo."
                : "Adicionais são sempre cobrados."
            }
            onChange={(e) => mudar({ tipo: e.target.value as TipoGrupo })}
          >
            <option value="complemento">Complemento</option>
            <option value="adicional">Adicional</option>
          </Selecao>
          <div className="grid grid-cols-3 items-end gap-2">
            {inteiro("minimo", "Mínimo")}
            {inteiro("maximo", "Máximo")}
            {inteiro("maxPorOpcao", "Por opção")}
          </div>
          <h3 className="pt-2 text-lg">Opções</h3>
          <ul className="divide-y divide-polpa/15">
            {form.opcoes.map((o, i) => (
              <li key={o.chave} className="space-y-2 py-3">
                <div className="grid grid-cols-[1fr_6.5rem] items-start gap-2">
                  <Campo rotulo="Opção" value={o.nome} maxLength={60} erro={campos[`opcoes.${i}.nome`]} onChange={(e) => mudarOpcao(o.chave, { nome: e.target.value })} />
                  <CampoDinheiro rotulo="Preço (R$)" valor={o.preco} erro={campos[`opcoes.${i}.preco`]} onMudar={(preco) => mudarOpcao(o.chave, { preco })} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4">
                  <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                    Cor no copo
                    <input type="color" className="h-11 w-14 cursor-pointer" value={o.cor} onChange={(e) => mudarOpcao(o.chave, { cor: e.target.value })} />
                  </label>
                  <Marcador rotulo="Disponível" marcado={o.disponivel} onMudar={(disponivel) => mudarOpcao(o.chave, { disponivel })} />
                  <div className="ml-auto flex">
                    <Ordem nome={o.nome || "opção"} indice={i} total={form.opcoes.length} onMover={(p) => mudar({ opcoes: mover(form.opcoes, i, p) })} />
                    <Botao variante="discreto" className="!text-morango" aria-label={`Remover ${o.nome || "opção"}`} onClick={() => mudar({ opcoes: form.opcoes.filter((x) => x.chave !== o.chave) })}>
                      Remover
                    </Botao>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Botao
            onClick={() =>
              mudar({
                opcoes: [
                  ...form.opcoes,
                  { chave: crypto.randomUUID?.() ?? String(Math.random()), nome: "", preco: "", cor: "#F2D675", disponivel: true },
                ],
              })
            }
          >
            Adicionar opção
          </Botao>
          {erro && <Alerta>{erro}</Alerta>}
        </div>
      </Dialogo>
      {confirmar === "descartar" && (
        <Confirmar titulo="Descartar alterações?" texto="O que você mudou neste grupo não será salvo." acao="Descartar" onConfirmar={onFechar} onFechar={() => setConfirmar(null)} />
      )}
      {confirmar === "excluir" && (
        <Confirmar
          titulo="Excluir grupo?"
          texto={`"${grupo?.nome}" e suas opções saem de todos os produtos.`}
          acao="Excluir"
          onFechar={() => setConfirmar(null)}
          onConfirmar={async () => {
            try {
              await chamar(`/api/painel/grupos/${grupo!.id}`, { metodo: "DELETE" });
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
