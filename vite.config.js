import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handleApiRequest } from './server/apiHandler.mjs';
import { getStore, getSecrets } from './server/store.mjs';

function thatsFitessApiPlugin() {
  return {
    name: 'thatsfitess-backend-api',
    configureServer(server) {
      getStore();
      getSecrets();
      server.middlewares.use(async (req, res, next) => {
        if (req.url === '/sw.js') {
          res.setHeader('Cache-Control', 'no-store, must-revalidate');
        }
        if (req.url && req.url.startsWith('/api/')) {
          const handled = await handleApiRequest(req, res);
          if (handled !== false) return;
        }
        next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), thatsFitessApiPlugin()],
  server: {
    port: 3000,
    open: false,
  },
  build: {
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'icons';
            return 'vendor';
          }
          if (id.includes('allExercisesMaster')) return 'exercises-master';
          if (id.includes('massiveFoodDatabase')) return 'food-master';
          if (id.includes('healthBlogCatalog') || id.includes('src/data/blog')) return 'blog-catalog';
        },
      },
    },
  },
});
