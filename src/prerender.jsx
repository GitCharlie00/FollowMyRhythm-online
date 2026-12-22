// Usato solo durante la build: disegna ogni pagina in HTML, così motori di ricerca e anteprime la leggono senza JavaScript.
/* eslint-disable react-refresh/only-export-components */
import { renderToStaticMarkup } from 'react-dom/server';
import App from './App.jsx';
import { ChordsPage, RhythmsPage } from './Guides.jsx';
import { DEFAULT_LANG, L, LANGS, pagePath, setLang } from './i18n/index.js';

const PAGES = { home: App, rhythmsPage: RhythmsPage, chordsPage: ChordsPage };

export { DEFAULT_LANG };
export const pages = () => Object.keys(LANGS).flatMap((lang) => Object.entries(PAGES).map(([page, Page]) => {
  setLang(lang, page);
  const { title, description } = page === 'home' ? L.meta : L[page];
  return {
    lang, page, title, description, h1: page === 'home' ? L.h1 : L[page].h1, locale: L.locale,
    path: pagePath(lang, page),
    alternates: Object.keys(LANGS).map((code) => [code, pagePath(code, page)]),
    html: renderToStaticMarkup(<Page />),
  };
}));
