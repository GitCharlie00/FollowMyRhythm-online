// Testi del sito. L è la lingua attiva: si imposta una volta sola, prima di disegnare la pagina.
import it from './it.js';
import en from './en.js';
import es from './es.js';
import fr from './fr.js';
import de from './de.js';
import pt from './pt.js';

export const LANGS = { it, en, es, fr, de, pt };
export const DEFAULT_LANG = 'it'; // sta alla radice del sito, le altre in /en/, /es/...

export let L = it;
export let lang = DEFAULT_LANG;
let up = './'; // dalla pagina corrente alla radice del sito

/** Indirizzo di una pagina rispetto alla radice: '' | 'en/' | 'en/guitar-chords/'. page: home, rhythmsPage, chordsPage. */
export const pagePath = (code, page = 'home') => (code === DEFAULT_LANG ? '' : `${code}/`) + (page === 'home' ? '' : `${LANGS[code][page].slug}/`);

export function setLang(code, page = 'home') {
  lang = Object.hasOwn(LANGS, code) ? code : DEFAULT_LANG;
  L = LANGS[lang];
  up = '../'.repeat(pagePath(lang, page).split('/').length - 1) || './';
}
export const href = (page = 'home', code = lang) => up + pagePath(code, page);
