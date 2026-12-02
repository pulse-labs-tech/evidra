import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

// Everything is a devDependency and bundled: the packaged app ships only
// out/, so main and preload need no node_modules at runtime.
export default defineConfig({
  main: { build: { externalizeDeps: false } },
  preload: { build: { externalizeDeps: false } },
  renderer: {
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
    build: { target: 'chrome140', minify: true },
  },
});
