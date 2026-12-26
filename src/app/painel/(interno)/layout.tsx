import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Moldura } from "@/components/painel/Moldura";
import { sessaoValida } from "@/components/painel/sessao";

export const dynamic = "force-dynamic";

export default async function LayoutInterno({ children }: { children: ReactNode }) {
  if (!(await sessaoValida())) redirect("/painel/entrar");
  return <Moldura>{children}</Moldura>;
}
