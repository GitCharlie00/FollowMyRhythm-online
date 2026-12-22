import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Su GitHub Actions l'indirizzo si ricava dal nome della repo; con un dominio proprio imposta SITE_URL.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '/').split('/');
const siteUrl = process.env.SITE_URL ?? (owner ? `https://${owner.toLowerCase()}.github.io/${repo}/` : '/');

export default defineConfig({
  base: './', // percorsi relativi: funziona con qualsiasi nome di repo
  plugins: [
    react(),
    { name: 'site-url', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl) } },
  ],
});
