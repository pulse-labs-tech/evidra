import { defineConfig } from 'vitest/config';

// main-process code that runs in plain Node (no Electron): encryption at rest and migration
export default defineConfig({ test: { include: ['src/**/*.test.ts'], environment: 'node' } });
