// Un brano: { title, bpm, parts: [{ name, chords, steps }] }. Durate in sedicesimi (4 = un tempo).
import { parseChords } from './chords.js';

export const DIRS = { D: 'Giù', U: 'Su', X: 'Stoppata', R: 'Pausa' };
export const LENGTHS = [[1, '1/16'], [2, '1/8'], [3, '1/8 col punto'], [4, '1/4'], [6, '1/4 col punto'], [8, '1/2']];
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
    const label = pos % 4 === 0 ? String(pos / 4 + 1) : pos % 4 === 2 ? 'e' : '';
    pos += s.len;
    return label;
  });
}

export const LEVELS = { facile: 'Facili', medio: 'Medi', difficile: 'Difficili', tre: 'In tre tempi' };
export const RHYTHMS = [
  { name: 'Quattro in giù', note: 'Per cominciare', code: 'D4D4D4D4', bpm: 70, level: 'facile' },
  { name: 'Canto di gruppo', note: 'Semplice e sostenuto', code: 'D4D4D2U2D2U2', bpm: 80, level: 'facile' },
  { name: 'Ottavi in giù', note: 'Dritto, da rock', code: 'D2D2D2D2D2D2D2D2', bpm: 90, level: 'facile' },
  { name: 'Passeggiata', note: 'Basso e risposta', code: 'D4D2U2D4D2U2', bpm: 84, level: 'facile' },
  { name: 'Da falò', note: 'Va bene quasi ovunque', code: 'D4D2U2R2U2D2U2', bpm: 90, level: 'medio' },
  { name: 'Ballata', note: 'Lento, con respiro', code: 'D6U2D4D2U2', bpm: 66, level: 'medio' },
  { name: 'In levare', note: 'Accento sul “e”', code: 'R2U2R2U2R2U2R2U2', bpm: 76, level: 'medio' },
  { name: 'Pop con stoppata', note: 'Colpo secco su 2 e 4', code: 'D2U2X2U2D2U2X2U2', bpm: 92, level: 'medio' },
  { name: 'Tre colpi larghi', note: 'Accenti spostati', code: 'D6D6D4', bpm: 88, level: 'medio' },
  { name: 'Sincopato', note: 'Il 2 e il 3 restano vuoti', code: 'D4R2U2R2U2D2U2', bpm: 80, level: 'difficile' },
  { name: 'Galoppo', note: 'Uno lungo, due corti', code: 'D2D1U1D2D1U1D2D1U1D2D1U1', bpm: 72, level: 'difficile' },
  { name: 'Funk', note: 'Stoppate e sedicesimi', code: 'D2X1U1R1U1D1U1X2R1U1D1U1D1U1', bpm: 70, level: 'difficile' },
  { name: 'Tre in giù', note: 'Il più semplice in tre', code: 'D4D4D4', bpm: 84, level: 'tre' },
  { name: 'Valzer', note: 'Il classico', code: 'D4D2U2D2U2', bpm: 100, level: 'tre' },
  { name: 'Tre scorrevole', note: 'La mano non si ferma', code: 'D2U2D2U2D2U2', bpm: 96, level: 'tre' },
  { name: 'Tre sospeso', note: 'Il 2 resta vuoto', code: 'D4R2U2D2U2', bpm: 90, level: 'tre' },
].map(({ code, ...r }) => ({ ...r, steps: parseSteps(code) }));
const rhythm = (name) => RHYTHMS.find((r) => r.name === name).steps;

export const PROGRESSIONS = [
  { name: 'Giro di DO', chords: 'DO LAm FA SOL' },
  { name: 'Giro di SOL', chords: 'SOL MIm DO RE' },
  { name: 'Giro di RE', chords: 'RE SIm SOL LA' },
  { name: 'Giro di LA', chords: 'LA FA#m RE MI' },
  { name: 'Quattro accordi pop', chords: 'SOL RE MIm DO' },
  { name: 'Pop in minore', chords: 'LAm FA DO SOL' },
  { name: 'Solo due accordi', chords: 'MIm RE' },
  { name: 'Tre accordi rock', chords: 'LA RE MI RE' },
  { name: 'Discesa malinconica', chords: 'LAm SOL FA MI' },
  { name: 'Canone', chords: 'RE LA SIm FA#m SOL RE SOL LA' },
  { name: 'Jazz', chords: 'REm7 SOL7 DOmaj7 LA7' },
  { name: 'Blues in LA', chords: 'LA7 LA7 LA7 LA7 RE7 RE7 LA7 LA7 MI7 RE7 LA7 MI7' },
];

// Solo brani tradizionali di pubblico dominio, e solo gli accordi.
export const SONGS = [
  { title: 'La casa del sole nascente', note: 'Tradizionale, con il FA', bpm: 104, parts: [
    { name: 'Prima parte', chords: 'LAm DO RE FA LAm DO MI MI', steps: rhythm('Tre scorrevole') },
    { name: 'Seconda parte', chords: 'LAm DO RE FA LAm MI LAm MI', steps: rhythm('Valzer') },
  ] },
  { title: 'When the Saints', note: 'Tradizionale, 3 accordi facili', bpm: 88, parts: [
    { name: 'Prima parte', chords: 'SOL SOL SOL SOL SOL SOL RE RE', steps: rhythm('Canto di gruppo') },
    { name: 'Seconda parte', chords: 'SOL SOL7 DO DO SOL RE SOL SOL', steps: rhythm('Da falò') },
  ] },
  { title: 'Amazing Grace', note: 'In tre tempi, lenta', bpm: 76, parts: [
    { name: 'Prima parte', chords: 'SOL SOL7 DO SOL SOL MIm RE RE', steps: rhythm('Tre in giù') },
    { name: 'Seconda parte', chords: 'SOL SOL7 DO SOL SOL RE SOL SOL', steps: rhythm('Valzer') },
  ] },
];
export const DEFAULT_SONG = SONGS[0];

function cleanPart(raw, i) {
  if (!raw || typeof raw.chords !== 'string') return null;
  const steps = parseSteps(Array.isArray(raw.steps)
    ? raw.steps.map((s) => `${s?.dir}${s?.len}`).join('') : raw.steps);
  if (!steps.length) return null;
  return {
    name: String(raw.name || `Parte ${i + 1}`).slice(0, 30),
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

/** Converte il salvataggio della prima versione di FollowMyRhythm. */
export function fromOldVersion(old) {
  if (!Array.isArray(old?.pattern)) return null;
  return cleanSong({
    title: old.title, chords: old.chords, bpm: old.bpm,
    steps: old.pattern.map((s) => ({ dir: s.direction === 'SU' ? 'U' : 'D', len: Math.round(s.duration * 4) })),
  });
}
