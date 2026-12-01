import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 20000,
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'server/**/*.test.ts'],
    env: { NUTRIFIT_DATA_DIR: path.resolve(__dirname, 'server/test/.data'), GEMINI_API_KEY: '' },
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
