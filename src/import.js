// Legge una canzone scritta come testo con accordi (sopra le parole, tra parentesi quadre o ChordPro).
// Tiene solo titolo, parti e accordi: le parole non vengono conservate.
import { getChord, plain } from './chords.js';
import { L } from './i18n/index.js';
import { MAX_PARTS } from './song.js';

const CHORD = /^(?:SOL|Sol|DO|Do|RE|Re|MI|Mi|FA|Fa|LA|La|SI|Si|[A-H])[#b]?(?:maj|min|dim|aug|sus|add|m|M|[-+°ø]|\d{1,2}|[#b]\d{1,2}|\([#b\d]+\))*(?:\/[A-Za-z]{1,3}[#b]?)?$/;
const SEPARATOR = /^(?:[|:.,–-]+|%)$/;
const TIMES = /^\(?(?:[x×](\d)|(\d)[x×])\)?$/i;
const HEADING = /^[[(]?\s*((?:intro|introduzione|strofa|verse|verso|ritornello|rit|chorus|estrofa|estribillo|coro|puente|couplet|pré-?refrain|pont|strophe|vers|kehrreim|brücke|estrofe|pré-?refrão|refrão|refrain|pre-?ritornello|pre-?chorus|ponte|bridge|special|inciso|finale|outro|coda|assolo|solo|strumentale|interludio|interlude)\.?(?:\s*\d+)?)\s*[\])]?\s*:?\s*(.*)$/i;
const DIRECTIVE = { soc: 'chorus', start_of_chorus: 'chorus', sov: 'verse', start_of_verse: 'verse', sob: 'bridge', start_of_bridge: 'bridge' };

const normal = (s) => s.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/º/g, '°');

/** Riporta un accordo a uno che sappiamo suonare, se il carattere resta lo stesso. */
function simplify(token) {
  const base = token.replace(/\/.*$/, '').replace(/[()]/g, '');
  const tries = [
    base,
    base.replace(/(maj|M)(?:9|11|13)$/, 'maj7'),
    base.replace(/(?:m7b5|ø7?|dim7|°7)$/, 'dim'),
    base.replace(/[79]sus4?$/, 'sus4'),
    base.replace(/(?:add|sus)?(?:9|11|13)$/, (x) => (/^(add|sus)/.test(x) ? '' : '7')),
    base.replace(/6$/, ''),
    base.replace(/5$/, ''),
  ];
  return tries.find((t) => getChord(t)) ?? token;
}

/** Accordi della riga, oppure null se è una riga di parole. */
function chordLine(line) {
  const found = [];
  let times = 1;
  for (const token of plain(line).replace(/\|/g, ' | ').split(/\s+/).filter(Boolean)) {
    const repeat = TIMES.exec(token);
    if (repeat) times = Math.max(1, Number(repeat[1] || repeat[2]));
    else if (token === '%' && found.length) found.push(found.at(-1));
    else if (CHORD.test(token)) found.push(token);
    else if (!SEPARATOR.test(token)) return null;
  }
  return found.length ? Array(times).fill(found).flat() : null;
}

export function importSong(text, fallbackTitle = '') {
  const parts = [];
  const simplified = new Map();
  let title = '';
  let part = null;
  const open = (name) => { part = { name: name.slice(0, 30), chords: [] }; parts.push(part); };
  const add = (tokens) => {
    if (!part) open(L.imp.song);
    for (const t of tokens) {
      const simple = simplify(t);
      if (simple !== t && getChord(simple)) simplified.set(t, simple);
      part.chords.push(simple);
    }
  };

  for (const raw of normal(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const directive = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i.exec(line);
    if (directive) {
      const [, key, value] = [directive[0], directive[1].toLowerCase(), directive[2]];
      if (key === 'title' || key === 't') title = value || title;
      else if (DIRECTIVE[key]) open(value || L.imp[DIRECTIVE[key]]);
      else if (/^(eoc|eov|eob|end_of_)/.test(key)) part = null;
      else if ((key === 'c' || key === 'comment') && HEADING.test(value || '')) open(value);
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const rest = heading[2] ? chordLine(heading[2]) : [];
      if (rest) { open(heading[1][0].toUpperCase() + heading[1].slice(1).toLowerCase()); add(rest); continue; }
    }
    const inline = [...line.matchAll(/\[([^\]]+)\]/g)].map((m) => plain(m[1].trim())).filter((c) => CHORD.test(c));
    if (inline.length) { add(inline); continue; }
    const chords = chordLine(line);
    if (chords) add(chords);
    else if (!title && !parts.length && line.length <= 80) title = line;
  }

  // "Ritornello" scritto da solo vuol dire: ripeti quello di prima.
  const key = (p) => p.name.toLowerCase().replace(/[\d\s.]+$/, '');
  const full = parts.map((p, i) => (p.chords.length ? p
    : { ...p, chords: parts.slice(0, i).findLast((q) => q.chords.length && key(q) === key(p))?.chords ?? [] }))
    .filter((p) => p.chords.length);
  return {
    title: title || fallbackTitle,
    parts: full.slice(0, MAX_PARTS).map((p) => ({ name: p.name, chords: p.chords.slice(0, 64).join(' ') })),
    simplified: [...simplified].map(([a, b]) => `${a} → ${b}`),
    unknown: [...new Set(full.flatMap((p) => p.chords).filter((c) => !getChord(c)))],
    cut: full.length > MAX_PARTS || full.some((p) => p.chords.length > 64),
  };
}
