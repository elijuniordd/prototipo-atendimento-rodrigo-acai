import Link from "next/link";
import { Topo, Vazio } from "@/components/loja/ui";

export default function NaoEncontrada() {
  return (
    <>
      <Topo />
      <main>
        <h1 className="sr-only">Página não encontrada</h1>
        <Vazio titulo="Essa página não existe" texto="O endereço pode ter sido digitado errado ou a página saiu do ar.">
          <Link href="/" className="botao botao-principal">
            Ver o cardápio
          </Link>
        </Vazio>
      </main>
    </>
  );
}
