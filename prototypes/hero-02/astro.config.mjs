import { defineConfig } from 'astro/config';
export default defineConfig({ build: { inlineStylesheets: 'always', format: 'directory', assets: 'assets' }, trailingSlash: 'ignore' });
