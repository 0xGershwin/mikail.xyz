// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { externalLinks } from './src/lib/md-external.mjs';
import checkExternal from './src/lib/check-external.mjs';

// Static output (deployed from dist/). External links: see src/lib/ext.ts.
export default defineConfig({
  site: 'https://www.mikail.xyz',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  markdown: { processor: satteri({ hastPlugins: [externalLinks] }) },
  integrations: [checkExternal()],
});
