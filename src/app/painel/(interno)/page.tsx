import type { Metadata } from "next";
import { TelaPedidos } from "@/components/painel/pedidos/TelaPedidos";

export const metadata: Metadata = { title: "Pedidos" };

export default function Pagina() {
  return <TelaPedidos />;
}
