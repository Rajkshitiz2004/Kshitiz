import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { portfolio } from './src/data/portfolio.config';

/** Writes <title> and meta tags from the config into index.html. */
function seo(): Plugin {
  const { title, description, url, image } = portfolio.meta;
  const meta = (attrs: Record<string, string>) => ({ tag: 'meta', attrs, injectTo: 'head' as const });
  return {
    name: 'portfolio-seo',
    transformIndexHtml: () => [
      { tag: 'title', children: title, injectTo: 'head' },
      meta({ name: 'description', content: description }),
      meta({ property: 'og:title', content: title }),
      meta({ property: 'og:description', content: description }),
      meta({ property: 'og:type', content: 'website' }),
      ...(url ? [meta({ property: 'og:url', content: url })] : []),
      ...(image ? [meta({ property: 'og:image', content: image })] : []),
    ],
  };
}

export default defineConfig({ plugins: [react(), tailwindcss(), seo()] });
