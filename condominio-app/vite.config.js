import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // caminhos relativos: o app funciona na raiz do domínio ou dentro de uma pasta.
  base: "./",
  // hls.js (player das câmeras) é carregado só quando a tela de câmeras abre.
  build: { chunkSizeWarningLimit: 700 },
});
