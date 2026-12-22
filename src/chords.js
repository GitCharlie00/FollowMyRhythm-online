// Accordi ricavati dalle posizioni sulla tastiera: suono e diagramma non possono divergere.
const OPEN_MIDI = [40, 45, 50, 55, 59, 64]; // MI LA RE SOL SI MI
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "Ré" e "Fá" senza accento. */
export const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const IT_TO_EN = { DO: 'C', RE: 'D', MI: 'E', FA: 'F', SOL: 'G', LA: 'A', SI: 'B' };
const EN_TO_IT = Object.fromEntries(Object.entries(IT_TO_EN).map(([it, en]) => [en, it]));

const QUALITY = {
  '': '', M: '', maj: '',
  m: 'm', min: 'm', '-': 'm',
  7: '7',
  m7: 'm7', min7: 'm7', '-7': 'm7',
  maj7: 'maj7', M7: 'maj7',
  sus4: 'sus4', sus: 'sus4', 4: 'sus4',
  sus2: 'sus2', 2: 'sus2',
  dim: 'dim', '°': 'dim',
};

export const INTERVALS = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6],
};

const x = null;
const OPEN_SHAPES = {
  C: [x, 3, 2, 0, 1, 0], D: [x, x, 0, 2, 3, 2], G: [3, 2, 0, 0, 0, 3],
  Dm: [x, x, 0, 2, 3, 1],
  C7: [x, 3, 2, 3, 1, 0], D7: [x, x, 0, 2, 1, 2], G7: [3, 2, 0, 0, 0, 1], B7: [x, 2, 1, 2, 0, 2],
  Dm7: [x, x, 0, 2, 1, 1],
  Cmaj7: [x, 3, 2, 0, 0, 0], Dmaj7: [x, x, 0, 2, 2, 2], Fmaj7: [x, x, 3, 2, 1, 0], Gmaj7: [3, 2, 0, 0, 0, 2],
  Dsus4: [x, x, 0, 2, 3, 3], Dsus2: [x, x, 0, 2, 3, 0],
};
// Forme mobili: si spostano con il barré partendo dalla corda di MI o di LA.
const E_FORM = {
  '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0], maj7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0],
};
const A_FORM = {
  '': [x, 0, 2, 2, 2, 0], m: [x, 0, 2, 2, 1, 0], 7: [x, 0, 2, 0, 2, 0],
  m7: [x, 0, 2, 0, 1, 0], maj7: [x, 0, 2, 1, 2, 0], sus4: [x, 0, 2, 2, 3, 0],
  sus2: [x, 0, 2, 2, 0, 0], dim: [x, 0, 1, 2, 1, x],
};

function parse(raw) {
  const text = plain(raw);
  const it = /^(DO|RE|MI|FA|SOL|LA|SI)(#|b)?(.*)$/i.exec(text);
  const m = it || /^([A-H])(#|b)?(.*)$/i.exec(text);
  if (!m || !Object.hasOwn(QUALITY, m[3])) return null;
  // H è il si naturale nella notazione tedesca.
  const letter = it ? IT_TO_EN[m[1].toUpperCase()] : m[1].toUpperCase().replace('H', 'B');
  return { letter, accidental: (m[2] || '').toLowerCase(), quality: QUALITY[m[3]] };
}

function shapeFor(root, letter, accidental, quality) {
  const open = OPEN_SHAPES[letter + accidental + quality];
  if (open) return open;
  const move = (form, base) => {
    if (!form) return null;
    const fret = (root - base + 12) % 12;
    return { fret, frets: form.map((f) => (f === null ? null : f + fret)) };
  };
  const options = [move(E_FORM[quality], 4), move(A_FORM[quality], 9)].filter(Boolean);
  return options.sort((a, b) => a.fret - b.fret)[0].frets;
}

const cache = new Map();

/** Accetta "SOL", "SIm", "FA#m7" ma anche "G", "Bm", "F#m7". null se non riconosciuto. */
export function getChord(text) {
  if (!cache.has(text)) {
    const p = parse(text);
    let chord = null;
    if (p) {
      const shift = p.accidental === '#' ? 1 : p.accidental === 'b' ? -1 : 0;
      const root = (PITCH[p.letter] + shift + 12) % 12;
      const frets = shapeFor(root, p.letter, p.accidental, p.quality);
      const tail = p.accidental + p.quality;
      chord = {
        root, quality: p.quality, frets,
        midi: frets.map((f, i) => (f === null ? null : OPEN_MIDI[i] + f)),
        it: EN_TO_IT[p.letter] + tail,
        en: p.letter + tail,
      };
    }
    cache.set(text, chord);
  }
  return cache.get(text);
}

export const parseChords = (text) => text.trim().split(/[\s|,]+/).filter(Boolean);
export const chordName = (text, notation) => getChord(text)?.[notation] ?? text;

export const ROOTS = ['DO', 'DO#', 'RE', 'MIb', 'MI', 'FA', 'FA#', 'SOL', 'SOL#', 'LA', 'SIb', 'SI'];
export const QUALITIES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', 'dim'];
/** Sposta di n semitoni; ciò che non è un accordo noto resta com'è. */
export function transpose(text, n, notation) {
  const chord = getChord(text);
  return chord ? chordName(ROOTS[(chord.root + n + 12) % 12] + chord.quality, notation) : text;
}
