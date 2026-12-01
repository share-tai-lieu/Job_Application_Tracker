import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [tailwindcss(), {
    name: 'lucide-client-directives',
    apply: 'build',
    enforce: 'pre',
    applyToEnvironment: environment => environment.config.consumer === 'client',
    transform: {
      filter: {
        id: /[/\\]node_modules[/\\]lucide-react[/\\]dist[/\\]esm[/\\](?:Icon|context)\.mjs$/
      },
      handler(code) {
        return {
          code: code.replace(/^(['"])use client\1;(?=\r?$)/m, directive => ' '.repeat(directive.length)),
          map: null
        };
      }
    }
  }],
  resolve: {
    alias: {
      '@jobtrack/contract': fileURLToPath(new URL('../../packages/jobtrack-contract/src/index.ts', import.meta.url))
    }
  },
  server: { proxy: { '/api': { target: 'http://127.0.0.1:64366', changeOrigin: false } } },
  preview: { proxy: { '/api': { target: 'http://127.0.0.1:64366', changeOrigin: false } } },
  build: { emptyOutDir: false }
});
