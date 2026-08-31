import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals:     true,
    testTimeout: 20_000,
    hookTimeout: 15_000,
    // Les tests API tapent une base partagée (pool de connexions restreint en
    // dev) : exécuter les fichiers en série évite qu'un test de charge n'affame
    // les autres. Le vrai parallélisme se retrouve en CI avec un pool plus large.
    fileParallelism: false,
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
