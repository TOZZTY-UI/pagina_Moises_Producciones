import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://producciones.saxeventos.cl',
  output: 'static',
  build: {
    redirects: true,
  },
  compressHTML: true,
  redirects: {
    '/personas/saxeventos': '/saxeventos/',
    '/personas/felipe-montupil': '/felipe-montupil/',
    '/personas/dgviolinista': '/dgviolinista/',
    '/personas/manudelrey': '/manudelrey/',
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      minify: true,
      cssMinify: true,
      sourcemap: false,
    },
  },

  integrations: [
    react(),
    sitemap({
      // la página 404 no son contenido indexable.
      filter: (page) => !page.endsWith('/404/'),
    }),
  ],
});
