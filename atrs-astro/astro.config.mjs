import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import node from '@astrojs/node';
import sanity from '@sanity/astro';

export default defineConfig({
  site: 'https://atrseng.co.ke',
  output: 'hybrid',
  adapter: node({ mode: 'standalone' }),
  integrations: [
    react(),
    markdoc(),
    sanity({
      projectId: 'oot573zw7',
      dataset: 'production',
      studioBasePath: '/studio',
      useCdn: false,
    }),
  ],
  vite: { server: { allowedHosts: true } },
});
