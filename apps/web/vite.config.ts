import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const appLastUpdated = new Date().toLocaleDateString('en-US', {
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  timeZone: 'UTC'
});

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_LAST_UPDATED__: JSON.stringify(appLastUpdated)
  },
  resolve: {
    alias: {
      '@sc-mapping/shared-types': path.resolve(import.meta.dirname, '../../packages/shared-types/src'),
      '@sc-mapping/parser': path.resolve(import.meta.dirname, '../../packages/parser/src'),
      '@sc-mapping/resolver': path.resolve(import.meta.dirname, '../../packages/resolver/src')
    }
  },
  server: {
    port: 5173
  }
});
