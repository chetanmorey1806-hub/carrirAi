import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // A phone cannot reach "localhost" on your computer, and cleartext HTTP is blocked: fail the build early.
  if (mode === 'android' && !/^https:\/\/(?!localhost|127\.)/.test(env.VITE_API_URL ?? ''))
    throw new Error('Android builds need VITE_API_URL set to your deployed https:// API in client/.env.android');
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy: { '/api': { target: env.VITE_DEV_API || 'http://localhost:5000', changeOrigin: false } } },
    build: { chunkSizeWarningLimit: 700 },
  };
});
