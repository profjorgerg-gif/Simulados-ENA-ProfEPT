import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" faz o site funcionar em qualquer endereço do GitHub Pages
// __VERSAO__: data e hora da publicação (vai no contexto dos chamados de suporte)
export default defineConfig({
  plugins: [react()],
  base: "./",
  define: { __VERSAO__: JSON.stringify(new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC") },
});
