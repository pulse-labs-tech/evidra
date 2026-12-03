import { defineConfig } from 'vitest/config';

// only our tests: native/whisper.cpp (cloned by build:native) ships its own
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
