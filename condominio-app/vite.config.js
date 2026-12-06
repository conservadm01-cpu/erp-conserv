import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // hls.js (player das câmeras) é carregado só quando a tela de câmeras abre.
  build: { chunkSizeWarningLimit: 700 },
});
