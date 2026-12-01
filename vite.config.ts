import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '::',
    port: 8080,
    proxy: {
      '/api': 'http://localhost:3333',
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': 'http://localhost:3333',
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas de gráficos em pacote próprio, carregado só nas telas que usam gráficos (B25).
        manualChunks(id) {
          // O helper CommonJS do Rollup é usado por todos os pacotes; fica no chunk sempre carregado.
          if (id.includes('commonjsHelpers')) return 'react';
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|recharts-scale|decimal\.js-light|lodash)[\\/]/.test(id)) return 'charts';
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|clsx|tailwind-merge)[\\/]/.test(id)) return 'react';
          if (/node_modules[\\/]date-fns[\\/]/.test(id)) return 'dates';
          return undefined;
        },
      },
    },
  },
});
