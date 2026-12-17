import { defineConfig } from 'vitest/config';

// Pruebas que necesitan el emulador de Firebase (se lanzan con `npm run test:emulador`).
export default defineConfig({
  test: { environment: 'node', include: ['tests-emulador/**/*.emu.test.ts'], testTimeout: 30000, hookTimeout: 30000, fileParallelism: false },
});
