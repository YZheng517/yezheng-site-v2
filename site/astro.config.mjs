// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/config/site.ts';

export default defineConfig({
  site: site.url,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'zh'],
    routing: { prefixDefaultLocale: false },
  },
  // three.js is its own lazily loaded chunk (~160 KB gzipped, docs/adr/0002); anything larger is worth a look
  vite: { build: { chunkSizeWarningLimit: 700 } },
  integrations: [
    sitemap({
      // drafts carry noindex and stay out of the sitemap
      filter: (page) => !site.unlisted.some((path) => page.endsWith(path)),
    }),
  ],
});
