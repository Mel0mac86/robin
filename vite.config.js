import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Un solo file HTML: si apre con doppio clic, senza server.
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 3000 } });
