const SEGREDO_DE_DESENVOLVIMENTO = "segredo-apenas-para-desenvolvimento-local-0000";

export function emProducao(): boolean {
  return process.env.NODE_ENV === "production";
}

export function segredoAuth(): string {
  const segredo = process.env.AUTH_SECRET ?? "";
  if (segredo.length >= 32) return segredo;
  if (emProducao()) throw new Error("Defina AUTH_SECRET com pelo menos 32 caracteres.");
  return SEGREDO_DE_DESENVOLVIMENTO;
}

/**
 * O driver trata "prefer", "require" e "verify-ca" como "verify-full" e avisa a cada início.
 * Escrever o modo por extenso mantém a mesma conferência de certificado, sem o aviso.
 */
export function urlDoBanco(url: string): string {
  return url.replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/, "$1verify-full");
}
