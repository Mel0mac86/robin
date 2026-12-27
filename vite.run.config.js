import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Versione video "Robin Hood Run": separata dal gioco, esce in dist-run/run.html
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { outDir: 'dist-run', chunkSizeWarningLimit: 3000, rollupOptions: { input: 'run.html' } } });
