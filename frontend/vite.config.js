import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const backendHost = process.env.BACKEND_HOST || 'localhost';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': `http://${backendHost}:8000`,
      '/media': `http://${backendHost}:8000`,
    },
  },
});
