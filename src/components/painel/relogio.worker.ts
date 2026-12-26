/// Relógio fora da aba: o navegador não atrasa tanto os intervalos de um worker em segundo plano.
const escopo = self as unknown as { postMessage: (mensagem: number) => void };
setInterval(() => escopo.postMessage(Date.now()), 5000);
