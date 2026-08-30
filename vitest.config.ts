import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals:     true,
    testTimeout: 20_000,
    hookTimeout: 15_000,
    // API tests run in node, UI component tests in jsdom
    environmentMatchGlobs: [
      ['server/tests/**', 'node'],
      ['src/**',          'jsdom'],
    ],
    include: [
      'server/tests/**/*.test.mjs',
      'src/**/*.test.{ts,tsx}',
    ],
    reporters: ['verbose'],
  },
});
