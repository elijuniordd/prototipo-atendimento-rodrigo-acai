"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Logotipo } from "@/components/marca/Logotipo";
import { ProvedorPedidos, usePedidos } from "./pedidos/ContextoPedidos";
import { hora } from "./formatos";
import { ControleLoja } from "./ControleLoja";
import { esquecerAlteracoes, haAlteracoes } from "./saida";
import { AvisosPedido } from "./pedidos/Avisos";
import { Botao, Confirmar, juntar } from "./ui";

const ITENS = [
  { href: "/painel", rotulo: "Pedidos", curto: "Pedidos", icone: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6" },
  { href: "/painel/cardapio", rotulo: "Cardápio", curto: "Cardápio", icone: "M4 6h16M4 12h16M4 18h10" },
  { href: "/painel/cupons", rotulo: "Cupons", curto: "Cupons", icone: "M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v11" },
  { href: "/painel/resumo", rotulo: "Resumo", curto: "Resumo", icone: "M5 20v-7M12 20V5M19 20v-10" },
  {
    href: "/painel/configuracoes",
    rotulo: "Configurações",
    curto: "Ajustes",
    icone: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6",
  },
];

const ativo = (caminho: string, href: string) =>
  href === "/painel" ? caminho === href : caminho.startsWith(href);

export function Moldura({ children }: { children: ReactNode }) {
  return (
    <ProvedorPedidos>
      <Interior>{children}</Interior>
    </ProvedorPedidos>
  );
}

function Interior({ children }: { children: ReactNode }) {
  const caminho = usePathname();
  const router = useRouter();
  const [destino, setDestino] = useState<string | null>(null);
  const { pedidos, novos, somLigado, somBloqueado, alternarSom, semConexao, atualizadoEm, fuso } = usePedidos();
  const pendentes = pedidos?.filter((p) => p.status === "recebido").length ?? 0;

  // Título da aba com a contagem de pedidos esperando.
  useEffect(() => {
    const nome = ITENS.find((i) => ativo(caminho, i.href))?.rotulo ?? "Painel";
    const titulo = `${pendentes ? `(${pendentes}) ` : ""}${nome} | Painel Rodrigo Açaí`;
    const aplicar = () => {
      if (document.title !== titulo) document.title = titulo;
    };
    aplicar();
    const observador = new MutationObserver(aplicar);
    observador.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observador.disconnect();
  }, [caminho, pendentes]);

  // Impede sair de uma tela com alterações sem salvar.
  useEffect(() => {
    const interceptar = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href^='/']");
      if (!link || link.getAttribute("target") === "_blank" || !haAlteracoes()) return;
      e.preventDefault();
      e.stopPropagation();
      setDestino(link.getAttribute("href"));
    };
    document.addEventListener("click", interceptar, true);
    return () => document.removeEventListener("click", interceptar, true);
  }, []);

  return (
    <div className="min-h-dvh">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:block focus:bg-banana focus:p-3">
        Ir para o conteúdo
      </a>
      <header className="sticky top-0 z-20 border-b border-polpa/15 bg-branco">
        <div className="flex min-h-14 items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
          <Link href="/painel" className="inline-flex min-h-11 items-center">
            <Logotipo className="!text-lg max-[429px]:!gap-0 max-[429px]:[&>svg]:size-9 max-[429px]:!text-[0px]" />
            <span className="sr-only">Pedidos</span>
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            <ControleLoja />
            <Botao onClick={alternarSom} className="!px-3 text-sm" aria-pressed={somLigado && !somBloqueado}>
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 9v6h4l5 4V5L8 9z" />
                {somLigado && !somBloqueado ? <path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" /> : <path d="m16 9 6 6m0-6-6 6" />}
              </svg>
              {somBloqueado ? "Ativar som" : somLigado ? "Som ligado" : "Sem som"}
            </Botao>
          </div>
        </div>
        {semConexao && (
          <div role="alert" className="bg-morango px-4 py-2 font-bold text-branco">
            Sem conexão. Pedidos novos não estão aparecendo
            {atualizadoEm ? ` (lista parada desde ${hora(new Date(atualizadoEm).toISOString(), fuso)})` : ""}. Confira a
            internet.
          </div>
        )}
        {somBloqueado && (
          <button
            type="button"
            onClick={alternarSom}
            className="block min-h-11 w-full cursor-pointer bg-espuma px-4 py-2 text-left font-semibold"
          >
            O navegador está bloqueando o som. Toque aqui para ouvir os pedidos novos.
          </button>
        )}
        {novos.size > 0 && caminho !== "/painel" && (
          <Link href="/painel" className="flex min-h-11 items-center bg-banana px-4 py-2 font-bold">
            {novos.size === 1 ? "1 pedido novo" : `${novos.size} pedidos novos`}. Ver pedidos
          </Link>
        )}
      </header>

      <div className="lg:flex">
        <nav
          aria-label="Painel"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-polpa/15 bg-branco pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:w-52 lg:shrink-0 lg:self-start lg:border-r lg:border-t-0 lg:pb-0"
        >
          <ul className="grid grid-cols-5 lg:flex lg:flex-col lg:gap-1 lg:p-3">
            {ITENS.map((item) => {
              const atual = ativo(caminho, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={atual ? "page" : undefined}
                    className={juntar(
                      "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
                      "lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-base",
                      atual ? "bg-espuma font-bold text-acai" : "text-polpa/80 hover:bg-espuma",
                    )}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="size-5"
                      aria-hidden="true"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={item.icone} />
                    </svg>
                    <span className="lg:hidden">{item.curto}</span>
                    <span className="hidden lg:inline">{item.rotulo}</span>
                    {item.href === "/painel" && pendentes > 0 && (
                      <span className="absolute right-2 top-1 min-w-5 rounded-full bg-banana px-1 text-center text-xs font-bold text-polpa lg:static lg:ml-auto">
                        {pendentes}
                        <span className="sr-only"> esperando aceite</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <main id="conteudo" className="min-w-0 flex-1 px-3 pb-44 pt-4 sm:px-5 lg:pb-28">
          {children}
        </main>
      </div>

      <AvisosPedido />

      {destino && (
        <Confirmar
          titulo="Sair sem salvar?"
          texto="Há alterações que ainda não foram salvas nesta tela."
          acao="Sair sem salvar"
          onFechar={() => setDestino(null)}
          onConfirmar={() => {
            esquecerAlteracoes();
            router.push(destino);
          }}
        />
      )}
    </div>
  );
}
