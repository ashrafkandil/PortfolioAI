import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiPort = Number(process.env.PORT) || 3001;
const webPort = Number(process.env.VITE_PORT) || 5173;

export default defineConfig({
  appType: 'spa',
  plugins: [
    react(),
    {
      name: 'journey-directory-index',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          req.url = req.url?.replace(/^\/journey\/?(\?|$)/, '/journey/index.html$1');
          next();
        });
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          req.url = req.url?.replace(/^\/journey\/?(\?|$)/, '/journey/index.html$1');
          next();
        });
      },
    },
  ],
  server: {
    open: true,
    host: '127.0.0.1',
    port: webPort,
    // The dev launcher selects a free port before starting Vite. Keep this
    // strict so a race or independently started Vite process fails clearly.
    strictPort: true,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
});
