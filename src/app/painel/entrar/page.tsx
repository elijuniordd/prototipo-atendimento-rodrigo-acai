import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Entrar } from "@/components/painel/Entrar";
import { sessaoValida } from "@/components/painel/sessao";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar" };

export default async function Pagina() {
  if (await sessaoValida()) redirect("/painel");
  return <Entrar />;
}
