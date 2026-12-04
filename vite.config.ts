import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  plugins: [viteSingleFile()],
  server: { host: true, port: 5173 },
  build: { assetsInlineLimit: 100000000, cssCodeSplit: false },
});
