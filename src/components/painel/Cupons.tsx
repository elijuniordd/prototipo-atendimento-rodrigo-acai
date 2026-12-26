"use client";

import { useState } from "react";
import { formatarDinheiro } from "@/lib/dinheiro";
import type { CupomPainel, DadosCupom, TipoCupom } from "@/lib/tipos";
import { camposDe, chamar, mensagemDe } from "./chamar";
import { diaCompleto } from "./formatos";
import {
  Alerta,
  Botao,
  Campo,
  CampoDinheiro,
  Carregando,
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

const desconto = (c: CupomPainel) => (c.tipo === "percentual" ? `${c.valor}%` : formatarDinheiro(c.valor));

export function TelaCupons() {
  const { dados, erro, recarregar } = useCarregar<{ cupons: CupomPainel[] }>("/api/painel/cupons");
  const [editando, setEditando] = useState<CupomPainel | "novo" | null>(null);

  return (
    <div className="mx-auto max-w-2xl">
      <Titulo
        acoes={
          <Botao variante="principal" onClick={() => setEditando("novo")}>
            Novo cupom
          </Botao>
        }
      >
        Cupons
      </Titulo>
      {!dados ? (
        <Carregando erro={erro} onTentar={recarregar} />
      ) : dados.cupons.length === 0 ? (
        <p className="py-6 text-polpa/75">Nenhum cupom criado.</p>
      ) : (
        <ul className="divide-y divide-polpa/15">
          {dados.cupons.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold break-all">{c.codigo}</p>
                <p>
                  {desconto(c)} de desconto
                  {c.minimo > 0 && `, a partir de ${formatarDinheiro(c.minimo)}`}
                </p>
                <p className="text-sm text-polpa/75">
                  {c.usos} {c.usos === 1 ? "uso" : "usos"}
                  {c.limiteUsos !== null && ` de ${c.limiteUsos}`}
                  {c.validade && `, vale até ${diaCompleto(c.validade)}`}
                </p>
                {!c.ativo && <p className="text-sm font-bold text-morango">Desativado</p>}
              </div>
              <Botao aria-label={`Editar cupom ${c.codigo}`} onClick={() => setEditando(c)}>
                Editar
              </Botao>
            </li>
          ))}
        </ul>
      )}
      {editando && (
        <EditorCupom
          cupom={editando === "novo" ? null : editando}
          onFechar={() => setEditando(null)}
          onSalvo={() => {
            setEditando(null);
            recarregar();
          }}
        />
      )}
    </div>
  );
}

function EditorCupom({ cupom, onFechar, onSalvo }: { cupom: CupomPainel | null; onFechar: () => void; onSalvo: () => void }) {
  const [codigo, setCodigo] = useState(cupom?.codigo ?? "");
  const [tipo, setTipo] = useState<TipoCupom>(cupom?.tipo ?? "percentual");
  const [valor, setValor] = useState(
    cupom ? (cupom.tipo === "percentual" ? String(cupom.valor) : textoDinheiro(cupom.valor)) : "",
  );
  const [minimo, setMinimo] = useState(cupom?.minimo ? textoDinheiro(cupom.minimo) : "");
  const [validade, setValidade] = useState(cupom?.validade ?? "");
  const [limite, setLimite] = useState(cupom?.limiteUsos ? String(cupom.limiteUsos) : "");
  const [ativo, setAtivo] = useState(cupom?.ativo ?? true);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [excluir, setExcluir] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const invalidos: Record<string, string> = {};
    const numero = tipo === "percentual" ? Number(valor) : paraCentavos(valor);
    if (!numero) invalidos.valor = tipo === "percentual" ? "Informe de 1 a 100." : ERRO_DINHEIRO;
    const piso = paraCentavos(minimo.trim() || "0");
    if (piso === null) invalidos.minimo = ERRO_DINHEIRO;
    setCampos(invalidos);
    if (Object.keys(invalidos).length) return setErro("Confira os campos marcados.");
    const dados: DadosCupom = {
      codigo: codigo.trim(),
      tipo,
      valor: numero!,
      minimo: piso!,
      validade: validade || null,
      limiteUsos: limite ? Number(limite) : null,
      ativo,
    };
    try {
      await chamar(cupom ? `/api/painel/cupons/${cupom.id}` : "/api/painel/cupons", {
        metodo: cupom ? "PUT" : "POST",
        corpo: dados,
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
        titulo={cupom ? "Editar cupom" : "Novo cupom"}
        onFechar={onFechar}
        rodape={
          <>
            {cupom && (
              <Botao variante="perigo" className="mr-auto" onClick={() => setExcluir(true)}>
                Excluir
              </Botao>
            )}
            <Botao type="submit" form="form-cupom" variante="principal">
              Salvar cupom
            </Botao>
          </>
        }
      >
        <form id="form-cupom" onSubmit={salvar} noValidate className="space-y-3">
          <Campo rotulo="Código" ajuda="Letras, números, - e _." autoCapitalize="characters" maxLength={30} value={codigo} erro={campos.codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} />
          <Selecao
            rotulo="Tipo de desconto"
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as TipoCupom);
              setValor("");
            }}
          >
            <option value="percentual">Porcentagem</option>
            <option value="valor">Valor em reais</option>
          </Selecao>
          {tipo === "percentual" ? (
            <Campo rotulo="Desconto (%)" inputMode="numeric" value={valor} erro={campos.valor} onChange={(e) => setValor(e.target.value.replace(/\D/g, ""))} />
          ) : (
            <CampoDinheiro rotulo="Desconto (R$)" valor={valor} erro={campos.valor} onMudar={setValor} />
          )}
          <CampoDinheiro rotulo="Valor mínimo em itens (R$)" ajuda="Opcional." valor={minimo} erro={campos.minimo} onMudar={setMinimo} />
          <Campo rotulo="Válido até" ajuda="Opcional. Vale até o fim do dia." type="date" value={validade} erro={campos.validade} onChange={(e) => setValidade(e.target.value)} />
          <Campo rotulo="Limite de usos" ajuda="Opcional." inputMode="numeric" value={limite} erro={campos.limiteUsos} onChange={(e) => setLimite(e.target.value.replace(/\D/g, ""))} />
          <Marcador rotulo="Cupom ativo" marcado={ativo} onMudar={setAtivo} />
          {erro && <Alerta>{erro}</Alerta>}
        </form>
      </Dialogo>
      {excluir && (
        <Confirmar
          titulo="Excluir cupom?"
          texto={`"${cupom?.codigo}" deixa de funcionar.`}
          acao="Excluir"
          onFechar={() => setExcluir(false)}
          onConfirmar={async () => {
            try {
              await chamar(`/api/painel/cupons/${cupom!.id}`, { metodo: "DELETE" });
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
