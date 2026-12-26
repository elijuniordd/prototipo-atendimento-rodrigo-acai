import type { Metadata } from "next";
import { AcompanharTela } from "@/components/loja/Acompanhar";
import { lerFusoNoServidor } from "@/components/loja/servidor";

export const metadata: Metadata = {
  title: "Acompanhar pedido",
  robots: { index: false, follow: false },
};

export default async function PaginaPedido({ params }: { params: Promise<{ token: string }> }) {
  return <AcompanharTela token={(await params).token} fuso={await lerFusoNoServidor()} />;
}
