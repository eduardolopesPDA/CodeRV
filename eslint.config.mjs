// Lint do repositório (não confundir com o analisador de código dos usuários em
// apps/api/src/modules/analysis/analyzers/eslint.analyzer.ts, que usa regras próprias
// passadas inline e não lê este arquivo). Só regras que pegam bug; estilo é do Prettier.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      // Casos do eval: código de exemplo, com problemas de propósito.
      "apps/api/eval/cases/**",
      // Esqueleto do runner do eval, vindo pronto.
      "apps/api/eval/run-eval.mjs",
      ".claude/**",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      // Prefixo _ marca "não usado de propósito" (ex.: o next do handler de erro do Express,
      // que precisa dos 4 parâmetros para ser reconhecido).
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["apps/api/**/*.{ts,js,mjs}", "apps/web/*.{js,ts}", "*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      // Só as duas regras clássicas; as do React Compiler ficam de fora por enquanto.
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  }
);
