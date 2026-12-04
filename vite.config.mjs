import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({base:'./',plugins:[viteSingleFile()],build:{outDir:'../dist',emptyOutDir:false,assetsInlineLimit:1000000}});
