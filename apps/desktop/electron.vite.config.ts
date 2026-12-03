import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import { resolve } from 'node:path';

// Everything is a devDependency and bundled: the packaged app ships only
// out/, so main and preload need no node_modules at runtime. The one native
// file (the whisper.cpp addon) ships as an extra resource.
export default defineConfig({
  main: {
    build: {
      externalizeDeps: false,
      rolldownOptions: {
        input: {
          index: resolve(import.meta.dirname, 'src/main/index.ts'),
          // runs in a utility process: owns the speech model, off the main thread
          'stt-worker': resolve(import.meta.dirname, 'src/main/stt-worker.ts'),
        },
      },
    },
  },
  preload: { build: { externalizeDeps: false } },
  renderer: {
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
    build: { target: 'chrome140', minify: true },
  },
});
