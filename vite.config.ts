import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0
  },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // main.ts = bootstrap à effets de bord (démarre le jeu à l'import) : hors périmètre
      exclude: ['src/main.ts'],
      reporter: ['text', 'json-summary', 'json', 'html'],
      reportsDirectory: 'coverage'
    }
  }
});
