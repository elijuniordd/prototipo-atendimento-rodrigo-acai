import { defineConfig, devices } from "@playwright/test";

const PORTA = Number(process.env.E2E_PORTA) || 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  // A tela do pedido consulta o servidor a cada 5 s: a espera precisa cobrir alguns ciclos.
  expect: { timeout: 20_000 },
  // Os testes mudam a mesma loja (pausa, horários): um de cada vez.
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORTA}`, locale: "pt-BR", trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "tsx tests/e2e/servidor.ts",
    url: `http://localhost:${PORTA}/api/saude`,
    env: { E2E_PORTA: String(PORTA) },
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
  },
});
