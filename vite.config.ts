import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/**
 * The header, the closing section and the <head> are the same on every page, so
 * they live once in src/parts. `<!-- part:end light=dusk -->` pulls one in, and
 * `{{light}}` inside it takes the value. A value with spaces goes in quotes.
 */
const parts: Plugin = {
  name: 'parts',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace(/<!-- part:(\w+)(.*?)-->/g, (_, name: string, args: string) => {
      const given = Object.fromEntries([...args.matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)].map((m) => [m[1], m[2] ?? m[3]]));
      return readFileSync(new URL(`./src/parts/${name}.html`, import.meta.url), 'utf8').trim().replace(/\{\{(\w+)\}\}/g, (_m, k: string) => given[k] ?? '');
    }),
  },
};

// The Abiram116.github.io repo serves from the domain root, so base stays '/'.
// The output is plain static files: four HTML pages, one stylesheet, a few scripts.
export default defineConfig({
  plugins: [parts],
  build: {
    target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900,
    rollupOptions: { input: { home: 'index.html', ai: 'ai/index.html', ask: 'ask/index.html', play: 'play/index.html' } },
  },
});
