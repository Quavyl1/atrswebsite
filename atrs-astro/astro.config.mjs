import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import keystatic from '@keystatic/astro';
import node from '@astrojs/node';

export default defineConfig({
  site: 'https://atrseng.co.ke',
  output: 'hybrid',
  adapter: node({ mode: 'standalone' }),
  integrations: [react(), markdoc(), keystatic()],
  vite: { server: { allowedHosts: true } },
});
