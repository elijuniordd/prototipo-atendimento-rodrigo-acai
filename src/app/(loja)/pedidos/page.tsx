import type { Metadata } from "next";
import { PedidosTela } from "@/components/loja/Pedidos";
import { lerFusoNoServidor } from "@/components/loja/servidor";

export const metadata: Metadata = { title: "Meus pedidos", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function PaginaPedidos() {
  return <PedidosTela fuso={await lerFusoNoServidor()} />;
}
