import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
const filesystemRequire = createRequire(realpathSync(new URL('./node_modules/@capacitor/filesystem/package.json', import.meta.url)));
export default defineConfig({
  resolve: { preserveSymlinks: true, alias: {'@capacitor/synapse': filesystemRequire.resolve('@capacitor/synapse')} },
  esbuild: false,
  base: './',
  build: { minify: false, cssMinify: false },
});
