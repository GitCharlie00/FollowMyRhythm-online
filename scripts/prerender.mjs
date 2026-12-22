// Dopo la build: scrive una pagina HTML completa per ogni lingua, più mappa del sito e manifest.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { GOOGLE_VERIFICATION, SITE_URL } from '../src/config.js';
import { DEFAULT_LANG, pages } from '../node_modules/.prerender/prerender.js';

const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '/').split('/');
const site = process.env.SITE_URL || (owner ? `https://${owner.toLowerCase()}.github.io/${repo}/` : SITE_URL);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const meta = (key, name, content) => `<meta ${key}="${name}" content="${esc(content)}" />`;

const template = await readFile('dist/index.html', 'utf8');
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'));
const all = pages();

for (const p of all) {
  const url = site + p.path;
  const up = '../'.repeat(p.path.split('/').length - 1) || './';
  const image = `${site}anteprima-${p.lang}.png`;
  const home = all.find((q) => q.lang === p.lang && q.page === 'home');
  const app = {
    '@type': 'WebApplication', '@id': `${site + home.path}#app`, name: 'FollowMyRhythm', url: site + home.path, description: home.description,
    applicationCategory: 'EducationalApplication', operatingSystem: 'Any', browserRequirements: 'JavaScript', inLanguage: p.lang,
    isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, image,
  };
  const graph = p.page === 'home' ? [app] : [
    { '@type': 'WebPage', '@id': url, url, name: p.h1, description: p.description, inLanguage: p.lang, isPartOf: { '@type': 'WebSite', name: 'FollowMyRhythm', url: site } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'FollowMyRhythm', item: site + home.path },
      { '@type': 'ListItem', position: 2, name: p.h1, item: url },
    ] },
  ];
  const head = [
    `<title>${esc(p.title)}</title>`,
    meta('name', 'description', p.description),
    `<link rel="canonical" href="${url}" />`,
    ...p.alternates.map(([code, path]) => `<link rel="alternate" hreflang="${code}" href="${site + path}" />`),
    `<link rel="alternate" hreflang="x-default" href="${site + p.alternates.find(([c]) => c === 'en')[1]}" />`,
    meta('property', 'og:type', 'website'), meta('property', 'og:site_name', 'FollowMyRhythm'), meta('property', 'og:locale', p.locale),
    meta('property', 'og:title', p.title), meta('property', 'og:description', p.description), meta('property', 'og:url', url),
    meta('property', 'og:image', image), meta('property', 'og:image:width', '1200'), meta('property', 'og:image:height', '630'),
    meta('name', 'twitter:card', 'summary_large_image'),
    ...(GOOGLE_VERIFICATION ? [meta('name', 'google-site-verification', GOOGLE_VERIFICATION)] : []),
    `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');

  let html = template.replace(/<title>.*?<\/title>/, () => head).replace('<html lang="it">', `<html lang="${p.lang}">`);
  // Le guide sono solo testo e disegni: niente JavaScript da scaricare.
  if (p.page !== 'home') html = html.replace(/\s*<script type="module".*?<\/script>/g, '').replace(/\s*<link rel="modulepreload".*?>/g, '').replace(/\s*<noscript>.*?<\/noscript>/s, '');
  html = html.replace(/(href|src)="\.\//g, `$1="${up}`);
  if (p.page === 'home' && up !== './') html = html.replace(`${up}manifest.webmanifest`, './manifest.webmanifest');
  html = html.replace('<div id="root"></div>', () => `<div id="root">${p.html}</div>`);
  await mkdir(`dist/${p.path}`, { recursive: true });
  await writeFile(`dist/${p.path}index.html`, html);
  if (p.page === 'home') {
    const icons = manifest.icons.map((i) => ({ ...i, src: up + i.src }));
    await writeFile(`dist/${p.path}manifest.webmanifest`, JSON.stringify({ ...manifest, lang: p.lang, description: p.description, icons }));
  }
}

const links = (p) => p.alternates.map(([code, path]) => `<xhtml:link rel="alternate" hreflang="${code}" href="${site + path}"/>`).join('');
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${all.map((p) => `<url><loc>${site + p.path}</loc>${links(p)}</url>`).join('\n')}
</urlset>
`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
await rm('node_modules/.prerender', { recursive: true });
console.log(`${all.length} pagine (${DEFAULT_LANG} alla radice) per ${site}`);
