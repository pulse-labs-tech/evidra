import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// share a local server through an ngrok tunnel (leading dot = any subdomain)
const allowedHosts = ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.app', '.ngrok.io'];

export default defineConfig({
  // React Compiler memoizes components and hooks at build time
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
  server: { port: 5173, allowedHosts },
  preview: { allowedHosts },
  build: {
    target: 'es2023',
    rolldownOptions: {
      output: {
        // long-lived vendor chunks: app deploys don't invalidate the framework cache
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'tanstack', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
  },
});
