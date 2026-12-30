import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
const filesystemRequire = createRequire(realpathSync(new URL('./node_modules/@capacitor/filesystem/package.json', import.meta.url)));
export default defineConfig({
  resolve: { preserveSymlinks: true, alias: {'@capacitor/synapse': filesystemRequire.resolve('@capacitor/synapse')} },
  base: './',
  // Safari 15.4 is the oldest supported iPhone browser. Fonts stay separate files so the offline cache can keep them between versions.
  build: { target: ['es2021', 'safari15'], cssTarget: 'safari15', assetsInlineLimit: 0 },
});
