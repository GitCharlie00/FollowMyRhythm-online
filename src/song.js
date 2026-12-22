// Un brano: { title, bpm, parts: [{ name, chords, steps }] }. Durate in sedicesimi (4 = un tempo).
import { chordName, parseChords } from './chords.js';
import { L, LANGS } from './i18n/index.js';

export const lengths = () => [[1, '1/16'], [2, '1/8'], [3, `1/8 ${L.editor.dotted}`], [4, '1/4'], [6, `1/4 ${L.editor.dotted}`], [8, '1/2']];
export const BPM_MIN = 40;
export const BPM_MAX = 200;
export const MAX_STEPS = 16;
export const MAX_PARTS = 16;
const MAX_CHORDS = 64; // per parte

export const clampBpm = (n) => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(n) || 80));

export function parseSteps(code) {
  const steps = [...String(code).matchAll(/([DUXR])([1-8])/g)].map((m) => ({ dir: m[1], len: Number(m[2]) }));
  return steps.slice(0, MAX_STEPS);
}
export const stepsCode = (steps) => steps.map((s) => s.dir + s.len).join('');
export const totalUnits = (steps) => steps.reduce((n, s) => n + s.len, 0);

/** Come si conta ad alta voce: "1 e 2 e". */
export function countLabels(steps) {
  let pos = 0;
  return steps.map((s) => {
    const label = pos % 4 === 0 ? String(pos / 4 + 1) : pos % 4 === 2 ? L.and : '';
    pos += s.len;
    return label;
  });
}

// I nomi stanno in src/i18n, nello stesso ordine.
export const RHYTHMS = [
  { code: 'D4D4D4D4', bpm: 70, level: 'facile' },
  { code: 'D4D4D2U2D2U2', bpm: 80, level: 'facile' },
  { code: 'D2D2D2D2D2D2D2D2', bpm: 90, level: 'facile' },
  { code: 'D4D2U2D4D2U2', bpm: 84, level: 'facile' },
  { code: 'D4D2U2R2U2D2U2', bpm: 90, level: 'medio' },
  { code: 'D6U2D4D2U2', bpm: 66, level: 'medio' },
  { code: 'R2U2R2U2R2U2R2U2', bpm: 76, level: 'medio' },
  { code: 'D2U2X2U2D2U2X2U2', bpm: 92, level: 'medio' },
  { code: 'D6D6D4', bpm: 88, level: 'medio' },
  { code: 'D4R2U2R2U2D2U2', bpm: 80, level: 'difficile' },
  { code: 'D2D1U1D2D1U1D2D1U1D2D1U1', bpm: 72, level: 'difficile' },
  { code: 'D2X1U1R1U1D1U1X2R1U1D1U1D1U1', bpm: 70, level: 'difficile' },
  { code: 'D4D4D4', bpm: 84, level: 'tre' },
  { code: 'D4D2U2D2U2', bpm: 100, level: 'tre' },
  { code: 'D2U2D2U2D2U2', bpm: 96, level: 'tre' },
  { code: 'D4R2U2D2U2', bpm: 90, level: 'tre' },
].map((r, id) => ({ ...r, id, steps: parseSteps(r.code) }));
export const LEVELS = ['facile', 'medio', 'difficile', 'tre'];

export const PROGRESSIONS = [
  'DO LAm FA SOL',
  'SOL MIm DO RE',
  'RE SIm SOL LA',
  'LA FA#m RE MI',
  'SOL RE MIm DO',
  'LAm FA DO SOL',
  'MIm RE',
  'LA RE MI RE',
  'LAm SOL FA MI',
  'RE LA SIm FA#m SOL RE SOL LA',
  'REm7 SOL7 DOmaj7 LA7',
  'LA7 LA7 LA7 LA7 RE7 RE7 LA7 LA7 MI7 RE7 LA7 MI7',
];

// Solo brani tradizionali di pubblico dominio, e solo gli accordi. Per ogni parte: accordi e numero del ritmo.
const BUILT_IN = [
  { bpm: 104, parts: [['LAm DO RE FA LAm DO MI MI', 14], ['LAm DO RE FA LAm MI LAm MI', 13]] },
  { bpm: 88, parts: [['SOL SOL SOL SOL SOL SOL RE RE', 1], ['SOL SOL7 DO DO SOL RE SOL SOL', 4]] },
  { bpm: 76, parts: [['SOL SOL7 DO SOL SOL MIm RE RE', 12], ['SOL SOL7 DO SOL SOL RE SOL SOL', 13]] },
];
export const inNotation = (chords, notation) => parseChords(chords).map((c) => chordName(c, notation)).join(' ');
export const builtInSongs = () => BUILT_IN.map(({ bpm, parts }, i) => ({
  title: L.songs[i][0], bpm,
  parts: parts.map(([chords, r], n) => ({ name: n ? L.partB : L.partA, chords: inNotation(chords, L.notation), steps: RHYTHMS[r].steps })),
}));

/** Un brano già pronto salvato in un'altra lingua prende i nomi di quella attuale. */
export function localizeBuiltIn(song) {
  const all = Object.values(LANGS);
  const i = song ? BUILT_IN.findIndex((_, n) => all.some((l) => l.songs[n][0] === song.title)) : -1;
  if (i < 0) return song;
  const name = (n) => (all.some((l) => l.partA === n) ? L.partA : all.some((l) => l.partB === n) ? L.partB : n);
  return { ...song, title: L.songs[i][0], parts: song.parts.map((p) => ({ ...p, name: name(p.name) })) };
}

function cleanPart(raw, i) {
  if (!raw || typeof raw.chords !== 'string') return null;
  const steps = parseSteps(Array.isArray(raw.steps)
    ? raw.steps.map((s) => `${s?.dir}${s?.len}`).join('') : raw.steps);
  if (!steps.length) return null;
  return {
    name: String(raw.name || L.part(i + 1)).slice(0, 30),
    chords: raw.chords.split(/\s+/).filter(Boolean).slice(0, MAX_CHORDS).map((c) => c.slice(0, 12)).join(' '),
    steps,
  };
}

/** Ripulisce dati da link, file o memoria. Accetta anche il vecchio formato a parte unica. */
export function cleanSong(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const parts = (Array.isArray(raw.parts) ? raw.parts : [raw]).slice(0, MAX_PARTS).map(cleanPart).filter(Boolean);
  if (!parts.length) return null;
  return { title: String(raw.title ?? '').slice(0, 80), bpm: clampBpm(Number(raw.bpm)), parts };
}

/** Le battute da suonare, una per accordo, in ordine. */
export function songBars(song) {
  const bars = song.parts.flatMap((p, part) => parseChords(p.chords).map((chord) => ({ chord, steps: p.steps, part })));
  return bars.length ? bars : [{ chord: 'DO', steps: song.parts[0].steps, part: 0 }];
}

export function songToHash(song) {
  const p = new URLSearchParams({ t: song.title, b: String(song.bpm) });
  for (const part of song.parts) {
    p.append('p', part.name);
    p.append('c', part.chords);
    p.append('r', stepsCode(part.steps));
  }
  return '#' + p;
}
export function songFromHash(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (!p.has('c') || !p.has('r')) return null;
  const [names, rhythms] = [p.getAll('p'), p.getAll('r')];
  return cleanSong({
    title: p.get('t'), bpm: p.get('b'),
    parts: p.getAll('c').map((chords, i) => ({ name: names[i], chords, steps: rhythms[i] })),
  });
}
