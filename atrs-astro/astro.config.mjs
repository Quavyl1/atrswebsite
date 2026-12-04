import { defineConfig, passthroughImageService } from 'astro/config';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';

export default defineConfig({
  site: 'https://atrseng.co.ke',
      image: { service: passthroughImageService() },
  integrations: [
    react(),
    markdoc(),
  ],
  vite: { server: { allowedHosts: true } },
});
