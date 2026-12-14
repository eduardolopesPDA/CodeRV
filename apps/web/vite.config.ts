import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Uma cópia só do React no bundle: a CLI do Prisma (Prisma Studio) instala outra versão na
    // raiz do node_modules, e as bibliotecas do front que ficam lá (React Router, React Query,
    // Monaco) resolveriam essa, quebrando os hooks ("Invalid hook call").
    dedupe: ["react", "react-dom"],
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
});
