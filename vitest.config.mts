import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['shared/**/*.test.ts', 'features/**/*.test.ts', 'constants/**/*.test.ts', 'lib/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'server/**', 'dist/**'],
  },
});
