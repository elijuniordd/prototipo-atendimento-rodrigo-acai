import { Cardapio } from "@/components/loja/Cardapio";
import { lerLojaNoServidor } from "@/components/loja/servidor";

export const dynamic = "force-dynamic";

export default async function PaginaInicial() {
  return <Cardapio inicial={await lerLojaNoServidor()} />;
}
