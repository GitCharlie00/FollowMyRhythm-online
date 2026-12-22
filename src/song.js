// Un brano: { title, chords, steps, bpm }. Durate dei passi in sedicesimi (4 = un tempo).
export const DIRS = { D: 'Giù', U: 'Su', X: 'Stoppata', R: 'Pausa' };
export const LENGTHS = [[1, '1/16'], [2, '1/8'], [3, '1/8 col punto'], [4, '1/4'], [6, '1/4 col punto'], [8, '1/2']];
export const BPM_MIN = 40;
export const BPM_MAX = 200;
export const MAX_STEPS = 16;
const MAX_CHORDS = 64;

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

export const RHYTHMS = [
  { name: 'Quattro in giù', note: 'Per cominciare', code: 'D4D4D4D4', bpm: 70 },
  { name: 'Da falò', note: 'Va bene quasi ovunque', code: 'D4D2U2R2U2D2U2', bpm: 90 },
  { name: 'Canto di gruppo', note: 'Semplice e sostenuto', code: 'D4D4D2U2D2U2', bpm: 80 },
  { name: 'Ballata', note: 'Lento, con respiro', code: 'D6U2D4D2U2', bpm: 66 },
  { name: 'Valzer', note: 'Tre tempi', code: 'D4D2U2D2U2', bpm: 100 },
  { name: 'In levare', note: 'Accento sul “e”', code: 'R2U2R2U2R2U2R2U2', bpm: 76 },
  { name: 'Pop con stoppata', note: 'Colpo secco su 2 e 4', code: 'D2U2X2U2D2U2X2U2', bpm: 92 },
  { name: 'Sedicesimi', note: 'Per polsi sciolti', code: 'D2D1U1D2D1U1D2D1U1D2D1U1', bpm: 72 },
].map(({ code, ...r }) => ({ ...r, steps: parseSteps(code) }));

export const PROGRESSIONS = [
  { name: 'Giro di DO', chords: 'DO LAm FA SOL' },
  { name: 'Giro di SOL', chords: 'SOL MIm DO RE' },
  { name: 'Quattro accordi pop', chords: 'SOL RE MIm DO' },
  { name: 'Solo due accordi', chords: 'MIm RE' },
  { name: 'Discesa malinconica', chords: 'LAm SOL FA MI' },
  { name: 'Blues in LA', chords: 'LA7 LA7 LA7 LA7 RE7 RE7 LA7 LA7 MI7 RE7 LA7 MI7' },
];

export const DEFAULT_SONG = { title: 'Giro di SOL', chords: 'SOL MIm DO RE', steps: RHYTHMS[1].steps, bpm: 80 };

/** Ripulisce dati da link o memoria: non ci si fida di nessuno dei due. */
export function cleanSong(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const steps = parseSteps(Array.isArray(raw.steps)
    ? raw.steps.map((s) => `${s?.dir}${s?.len}`).join('') : raw.steps);
  if (!steps.length || typeof raw.chords !== 'string') return null;
  return {
    title: String(raw.title ?? '').slice(0, 80),
    chords: raw.chords.split(/\s+/).filter(Boolean).slice(0, MAX_CHORDS).join(' ').slice(0, 600),
    steps,
    bpm: clampBpm(Number(raw.bpm)),
  };
}

export function songToHash(song) {
  return '#' + new URLSearchParams({
    t: song.title, c: song.chords, r: stepsCode(song.steps), b: String(song.bpm),
  });
}
export function songFromHash(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (!p.has('c') || !p.has('r')) return null;
  return cleanSong({ title: p.get('t'), chords: p.get('c'), steps: p.get('r'), bpm: p.get('b') });
}

/** Converte il salvataggio della prima versione di FollowMyRhythm. */
export function fromOldVersion(old) {
  if (!Array.isArray(old?.pattern)) return null;
  return cleanSong({
    title: old.title, chords: old.chords, bpm: old.bpm,
    steps: old.pattern.map((s) => ({ dir: s.direction === 'SU' ? 'U' : 'D', len: Math.round(s.duration * 4) })),
  });
}
