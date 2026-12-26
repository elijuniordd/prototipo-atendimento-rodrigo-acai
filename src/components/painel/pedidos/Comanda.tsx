"use client";

import { createPortal } from "react-dom";
import { formatarDinheiro } from "@/lib/dinheiro";
import type { LinhaOpcao, PedidoPainel } from "@/lib/tipos";
import { formatarTelefone, ROTULOS_PAGAMENTO } from "@/lib/whatsapp";
import { diaCompleto, hora } from "../formatos";
import { diaLocal } from "@/lib/horario";
import { linhaEndereco, textoTroco } from "./util";
import "./comanda.css";

const linha = (l: LinhaOpcao) => (l.quantidade > 1 ? `${l.quantidade}x ${l.nome}` : l.nome);

/** Comanda de 80 mm. Fica escondida na tela e é a única coisa que sai na impressão. */
export function Comanda({ pedido, loja, fuso }: { pedido: PedidoPainel; loja: string; fuso: string }) {
  const troco = textoTroco(pedido);
  return createPortal(
    <div className="comanda">
      <p className="comanda-centro">
        <strong>{loja}</strong>
      </p>
      <p className="comanda-numero">Pedido #{pedido.numero}</p>
      <p className="comanda-centro">
        {diaCompleto(diaLocal(new Date(pedido.criadoEm), fuso))} {hora(pedido.criadoEm, fuso)}
      </p>
      <p className="comanda-tipo">{pedido.tipo === "entrega" ? "ENTREGA" : "RETIRADA"}</p>
      <p>{pedido.nome}</p>
      <p>{formatarTelefone(pedido.telefone)}</p>
      {pedido.endereco && (
        <>
          <p>{linhaEndereco(pedido.endereco)}</p>
          {pedido.endereco.referencia && <p>Ref.: {pedido.endereco.referencia}</p>}
        </>
      )}
      <hr />
      {pedido.itens.map((item, i) => (
        <div key={i} className="comanda-item">
          <p>
            <strong>
              {item.quantidade}x {item.nome} ({item.tamanho})
            </strong>
          </p>
          {item.complementos.map((l) => (
            <p key={l.opcaoId}>&nbsp;&nbsp;{linha(l)}</p>
          ))}
          {item.adicionais.map((l) => (
            <p key={l.opcaoId}>&nbsp;&nbsp;+ {linha(l)}</p>
          ))}
          {item.observacao && (
            <p>
              <strong>Obs.: {item.observacao}</strong>
            </p>
          )}
          <p className="comanda-direita">{formatarDinheiro(item.total)}</p>
        </div>
      ))}
      {pedido.observacao && (
        <p>
          <strong>Obs. do pedido: {pedido.observacao}</strong>
        </p>
      )}
      <hr />
      <p>Subtotal: {formatarDinheiro(pedido.subtotal)}</p>
      {pedido.desconto > 0 && <p>Desconto: -{formatarDinheiro(pedido.desconto)}</p>}
      {pedido.tipo === "entrega" && <p>Entrega: {formatarDinheiro(pedido.taxa)}</p>}
      <p className="comanda-total">Total: {formatarDinheiro(pedido.total)}</p>
      <p>Pagamento: {ROTULOS_PAGAMENTO[pedido.pagamento]}</p>
      {troco && (
        <p>
          <strong>{troco}</strong>
        </p>
      )}
    </div>,
    document.body,
  );
}
