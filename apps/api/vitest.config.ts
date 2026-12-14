import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    globalSetup: ["test/global-setup.ts"],
    setupFiles: ["test/setup-env.ts"],
    // A primeira checagem de tipos carrega o lib.dom do TypeScript (vários MB): costuma levar
    // ~2,5 s, mas numa máquina com pouca memória livre chegou a 8-15 s e estourava os 5 s padrão.
    // Os testes que medem travamento (ReDoS do ESLint) têm o próprio limite, bem menor.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
