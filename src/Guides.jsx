// Le due guide: pagine statiche, senza JavaScript, generate da src/prerender.jsx.
import { QUALITIES, ROOTS, chordName, getChord } from './chords.js';
import { Diagram, Stroke } from './Glyphs.jsx';
import { L, href } from './i18n/index.js';
import { Footer, Support, TopBar } from './Site.jsx';
import { LEVELS, PROGRESSIONS, RHYTHMS, countLabels, inNotation, songToHash } from './song.js';

const playLink = (title, chords, rhythm, bpm = rhythm.bpm) => href() + songToHash({
  title, bpm, parts: [{ name: L.partA, chords: inNotation(chords, L.notation), steps: rhythm.steps }],
});

function Guide({ page, children }) {
  const T = L[page];
  return (
    <>
      <TopBar page={page} />
      <main className="guide">
        <section className="stage">
          <div className="wrap">
            <h1>{T.h1}</h1>
            <p>{T.intro}</p>
            <a className="cta" href={href()}>{L.guide.home}</a>
          </div>
        </section>
        <div className="wrap reading">
          <h2>{T.read}</h2>
          <p>{T.readText}</p>
        </div>
        {children}
        <div className="wrap reading">
          <h2>{L.guide.faq}</h2>
          {T.faq.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}
        </div>
        <Support />
      </main>
      <Footer page={page} />
    </>
  );
}

export function RhythmsPage() {
  return (
    <Guide page="rhythmsPage">
      {LEVELS.map((level) => (
        <section className="wrap" key={level}>
          <h2>{L.levels[level]}</h2>
          <div className="patterns">
            {RHYTHMS.filter((r) => r.level === level).map((r) => {
              const [name, note] = L.rhythms[r.id];
              const labels = countLabels(r.steps);
              return (
                <article key={r.id}>
                  <h3>{name}</h3>
                  <p>{note}, {r.bpm} bpm</p>
                  <div className="lane" role="img" aria-label={r.steps.map((s) => L.dirs[s.dir].toLowerCase()).join(', ')}>
                    <div className="strings">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</div>
                    {r.steps.map((s, i) => <div key={i} className={`step ${s.dir} len${s.len}`}><Stroke dir={s.dir} /><b>{labels[i]}</b></div>)}
                  </div>
                  <a className="link" href={playLink(name, 'SOL MIm DO RE', r)} aria-label={`${L.guide.playIt}: ${name}`}>{L.guide.playIt}</a>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </Guide>
  );
}

const fingering = (chord) => {
  const dash = chord.frets.some((f) => f > 9) ? '-' : '';
  return chord.frets.map((f) => f ?? 'x').join(dash);
};

export function ChordsPage() {
  const other = L.notation === 'it' ? 'en' : null; // dove si dice DO, serve anche C
  const label = (c) => chordName(c, L.notation);
  return (
    <Guide page="chordsPage">
      <nav className="wrap jump" aria-label={L.editor.root}>
        {ROOTS.map((r, i) => <a key={r} href={`#n${i}`}>{label(r)}</a>)}
      </nav>
      {ROOTS.map((root, i) => (
        <section className="wrap" key={root} id={`n${i}`}>
          <h2>{label(root)}{other && ` (${chordName(root, other)})`}</h2>
          <div className="chart">
            {QUALITIES.map((q) => (
              <figure key={q}>
                <figcaption>{label(root + q)}{other && <span> {chordName(root + q, other)}</span>}</figcaption>
                <Diagram name={root + q} />
                <code>{fingering(getChord(root + q))}</code>
              </figure>
            ))}
          </div>
        </section>
      ))}
      <section className="wrap">
        <h2>{L.chordsPage.progressions}</h2>
        <p>{L.chordsPage.progressionsText}</p>
        <ul className="loops">
          {PROGRESSIONS.map((chords, i) => (
            <li key={chords}>
              <strong>{L.progressions[i]}</strong><span>{inNotation(chords, L.notation)}</span>
              <a className="link" href={playLink(L.progressions[i], chords, RHYTHMS[1])} aria-label={`${L.guide.playIt}: ${L.progressions[i]}`}>{L.guide.playIt}</a>
            </li>
          ))}
        </ul>
      </section>
    </Guide>
  );
}
