import type { Metadata } from "next";
import { TelaCupons } from "@/components/painel/Cupons";

export const metadata: Metadata = { title: "Cupons" };

export default function Pagina() {
  return <TelaCupons />;
}
