import test from 'node:test';
import assert from 'node:assert/strict';
import { getChord, INTERVALS, chordName, parseChords } from '../src/chords.js';
import * as S from '../src/song.js';
import { transpose } from '../src/chords.js';
import { importSong } from '../src/import.js';

const ROOTS = ['DO', 'DO#', 'REb', 'RE', 'RE#', 'MIb', 'MI', 'FA', 'FA#', 'SOLb', 'SOL', 'SOL#', 'LAb', 'LA', 'LA#', 'SIb', 'SI'];

test('ogni accordo ha solo note sue (la quinta si può omettere nelle settime) e la tonica al basso', () => {
  for (const root of ROOTS) for (const q of Object.keys(INTERVALS)) {
    const c = getChord(root + q);
    const notes = c.midi.filter((m) => m !== null);
    const got = [...new Set(notes.map((m) => (m - c.root + 120) % 12))].sort((a, b) => a - b);
    const wanted = INTERVALS[q].filter((n) => got.includes(n) || n !== 7 || INTERVALS[q].length < 4);
    assert.deepEqual(got, wanted, root + q);
    assert.equal(notes[0] % 12, c.root, `basso di ${root + q}`);
    const fretted = c.frets.filter((f) => f > 0);
    assert.ok(Math.max(...fretted) - Math.min(...fretted) <= 3, `${root + q} suonabile`);
  }
});
test('notazione italiana e inglese equivalenti', () => {
  for (const [it, en] of [['DO', 'C'], ['SIm', 'Bm'], ['SIb', 'Bb'], ['FA#m7', 'F#m7'], ['REm', 'Dm']]) {
    assert.deepEqual(getChord(it).midi, getChord(en).midi);
    assert.equal(chordName(en, 'it'), it);
    assert.equal(chordName(it, 'en'), en);
  }
  assert.equal(getChord('XX'), null);
  assert.equal(getChord('DOconstructor'), null);
  assert.deepEqual(parseChords(' SOL | RE,DO '), ['SOL', 'RE', 'DO']);
});
test('i link riportano lo stesso brano, anche con # e accenti', () => {
  const song = { title: 'Però & così', bpm: 97, parts: [
    { name: 'Strofa', chords: 'FA#m SIb DO', steps: S.RHYTHMS[6].steps },
    { name: 'Rit.', chords: 'RE LA', steps: S.RHYTHMS[1].steps }] };
  assert.deepEqual(S.songFromHash(S.songToHash(song)), song);
});
test('link rovinati non rompono nulla', () => {
  for (const h of ['', '#', '#c=DO', '#c=DO&r=zzz', '#come-funziona']) assert.equal(S.songFromHash(h), null);
  const s = S.songFromHash('#c=DO&r=' + 'D9D4'.repeat(50) + '&b=9999');
  assert.equal(s.parts[0].steps.length, S.MAX_STEPS);
  assert.equal(s.bpm, 200);
});
test('ritmi pronti: battute intere e accordi riconosciuti', () => {
  for (const r of S.RHYTHMS) assert.ok([12, 16].includes(S.totalUnits(r.steps)), r.name);
  for (const p of S.PROGRESSIONS) for (const c of parseChords(p.chords)) assert.ok(getChord(c), c);
  assert.deepEqual(S.countLabels(S.RHYTHMS.find((r) => r.name === 'Ballata').steps), ['1', 'e', '3', '4', 'e']);
});
test('i link e i salvataggi della versione precedente si aprono ancora', () => {
  const s = S.songFromHash('#t=Giro+di+DO&c=DO+LAm+FA+SOL&r=D4D4D2U2D2U2&b=80');
  assert.equal(s.title, 'Giro di DO');
  assert.deepEqual(s.parts.map((p) => p.chords), ['DO LAm FA SOL']);
  assert.equal(S.cleanSong({ title: 'x', chords: 'SOL', steps: [{ dir: 'D', len: 4 }], bpm: 70 }).parts.length, 1);
});
test('brani pronti: ogni accordo esiste e i dati passano la pulizia', () => {
  for (const { note, ...song } of S.SONGS) {
    assert.ok(note);
    assert.deepEqual(S.cleanSong(song), song);
    for (const b of S.songBars(song)) assert.ok(getChord(b.chord), b.chord);
  }
});
test('trasporto', () => {
  assert.equal(transpose('SOL', 2, 'it'), 'LA');
  assert.equal(transpose('DOm7', -1, 'it'), 'SIm7');
  assert.equal(transpose('SI', 1, 'en'), 'C');
  assert.equal(transpose('XX', 1, 'it'), 'XX');
});
test('importa accordi sopra le parole, con parti e ripetizioni', () => {
  const r = importSong(`Titolo di prova

Intro: SOL RE x2
Strofa 1
SOL          RE/FA#
La sera che si va
Mim   DO9
Mi fa pensare a te
Ritornello:
| DO | % | RE7 |
La la la
Strofa 2
LA- SI7
Solo parole qui
Ritornello`);
  assert.equal(r.title, 'Titolo di prova');
  assert.deepEqual(r.parts, [
    { name: 'Intro', chords: 'SOL RE SOL RE' },
    { name: 'Strofa 1', chords: 'SOL RE Mim DO7' },
    { name: 'Ritornello', chords: 'DO DO RE7' },
    { name: 'Strofa 2', chords: 'LA- SI7' },
    { name: 'Ritornello', chords: 'DO DO RE7' },
  ]);
  assert.deepEqual(r.simplified, ['RE/FA# → RE', 'DO9 → DO7']);
});
test('importa ChordPro e segnala ciò che non conosce', () => {
  const r = importSong('{title: Prova}\n[Verse]\n[G]Hello [Bm7b5]there [Caug]you\n{soc}\n[F♯m]Oh [Cadd9]oh\n{eoc}');
  assert.equal(r.title, 'Prova');
  assert.deepEqual(r.parts, [{ name: 'Verse', chords: 'G Bdim Caug' }, { name: 'Ritornello', chords: 'F#m C' }]);
  assert.deepEqual(r.unknown, ['Caug']);
  assert.deepEqual(importSong('Solo parole\nsenza accordi').parts, []);
});
test('l’esempio mostrato nella finestra si carica davvero', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/ImportDialog.jsx', import.meta.url), 'utf8');
  const r = importSong(/EXAMPLE = `([^`]+)`/.exec(source)[1]);
  assert.equal(r.title, 'La mia canzone');
  assert.deepEqual(r.parts, [{ name: 'Strofa', chords: 'SOL DO SOL RE7' }, { name: 'Ritornello', chords: 'DO SOL RE7 SOL' }]);
});
