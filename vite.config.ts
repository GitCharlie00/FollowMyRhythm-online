import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Su GitHub Actions l'indirizzo si ricava dal nome della repo; con un dominio proprio imposta SITE_URL.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '/').split('/');
const siteUrl = process.env.SITE_URL ?? (owner ? `https://${owner.toLowerCase()}.github.io/${repo}/` : '/');

// Il browser esegue solo file di questo sito: niente script, invii di dati o moduli verso l'esterno.
const csp = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self'",
  "manifest-src 'self'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

export default defineConfig({
  base: './', // percorsi relativi: funziona con qualsiasi nome di repo
  plugins: [
    react(),
    {
      name: 'sicurezza', apply: 'build', // in sviluppo Vite ha bisogno di script in linea
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
      ],
    },
    { name: 'site-url', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl) } },
  ],
});
