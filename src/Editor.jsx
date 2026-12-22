import { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Minus, Plus, Trash2, Volume2 } from 'lucide-react';
import { QUALITIES, ROOTS, chordName, getChord, parseChords } from './chords.js';
import { L, href, lang } from './i18n/index.js';
import { MAX_PARTS, MAX_STEPS, PROGRESSIONS, countLabels, inNotation, lengths, totalUnits } from './song.js';
import { Diagram, Stroke } from './Glyphs.jsx';

const MODES = ['tap', 'text', 'ready'];

/** Editor della canzone: i comandi di un accordo o di una pennata compaiono solo quando la tocchi. */
export default function Editor({
  song, cur, notation, playing, onPart, onChords, onSelectPart, onAddPart, onMovePart, onRemovePart,
  onTitle, onShiftKey, onSave, onUndoable, onPreview, onRhythms,
}) {
  const [mode, setMode] = useState('tap');
  const [chordAt, setChordAt] = useState(null);
  const [stepAt, setStepAt] = useState(null);

  const T = L.editor;
  const part = song.parts[cur];
  const { steps } = part;
  const list = parseChords(part.chords);
  const unknown = [...new Set(list.filter((c) => !getChord(c)))];
  const labels = countLabels(steps);
  const beats = totalUnits(steps) / 4;
  const show = (c) => chordName(c, notation);

  const ci = chordAt !== null && chordAt < list.length ? chordAt : null;
  const chord = ci === null ? null : getChord(list[ci]);
  const si = stepAt !== null && stepAt < steps.length ? stepAt : null;
  const step = si === null ? null : steps[si];

  const openMode = (id) => {
    const same = inNotation(part.chords, notation);
    if (id === 'text' && same !== part.chords) onChords(same, 0);
    setMode(id);
  };
  const write = (next, at) => { onChords(next.join(' '), Math.max(0, at)); setChordAt(next.length ? Math.max(0, at) : null); };
  const pickChord = (root, quality) => {
    const name = show(root + quality);
    write(list.map((c, i) => (i === ci ? name : c)), ci);
    onPreview(name);
  };
  const addChord = () => write([...list, list.at(-1) ?? show('DO')], list.length);
  const tapChord = (i) => {
    if (i === ci) { setChordAt(null); return; }
    write(list, i);
    onPreview(list[i]);
  };

  const setSteps = (next) => onPart({ steps: next });
  const editStep = (change) => setSteps(steps.map((s, i) => (i === si ? { ...s, ...change } : s)));
  const addStep = () => {
    setSteps([...steps, { dir: steps.at(-1).dir === 'D' ? 'U' : 'D', len: 2 }]);
    setStepAt(steps.length);
  };

  return (
    <section className="build">
      <div className="wrap">
        <div className="songhead">
          <div>
            <label htmlFor="title">{T.editing}</label>
            <input id="title" className="bigtitle" value={song.title} maxLength={80} placeholder={T.title} autoComplete="off" onChange={(e) => onTitle(e.target.value)} />
          </div>
          <div className="key" role="group" aria-label={T.keyAll}>
            <button aria-label={T.down} onClick={() => onShiftKey(-1)}><Minus /></button>
            <span>{T.key}</span>
            <button aria-label={T.up} onClick={() => onShiftKey(1)}><Plus /></button>
          </div>
          <button className="save" onClick={onSave}>{T.save}</button>
        </div>

        <div className="tabs" role="group" aria-label={T.parts}>
          {song.parts.map((p, i) => (
            <button key={i} aria-pressed={i === cur} onClick={() => onSelectPart(i)}>{p.name || L.part(i + 1)}</button>
          ))}
          <button className="addpart" disabled={song.parts.length >= MAX_PARTS} onClick={onAddPart}><Plus aria-hidden="true" />{T.addPart}</button>
        </div>

        <div className="sheet">
          {song.parts.length > 1 && (
            <div className="parthead">
              <input id="partName" aria-label={T.partName} value={part.name} maxLength={30} autoComplete="off" onChange={(e) => onPart({ name: e.target.value })} />
              <button aria-label={T.before} disabled={cur === 0} onClick={() => onMovePart(-1)}><ChevronLeft /></button>
              <button aria-label={T.after} disabled={cur === song.parts.length - 1} onClick={() => onMovePart(1)}><ChevronRight /></button>
              <button aria-label={T.removePart} onClick={onRemovePart}><Trash2 /></button>
            </div>
          )}

          <div className="blockhead">
            <h3>{T.chords}</h3>
            <div className="modes" role="group" aria-label={T.modeLabel}>
              {MODES.map((id, i) => <button key={id} aria-pressed={mode === id} onClick={() => openMode(id)}>{T.modes[i]}</button>)}
            </div>
          </div>

          {mode === 'tap' && (
            <>
              <div className="tiles">
                {list.map((c, i) => (
                  <button key={i} className={getChord(c) ? '' : 'bad'} aria-pressed={i === ci} onClick={() => tapChord(i)}>
                    <strong>{show(c)}</strong><Diagram name={c} />
                  </button>
                ))}
                <button className="plus" aria-label={T.addChord} disabled={list.length >= 64} onClick={addChord}><Plus /></button>
              </div>
              {ci === null
                ? <div className="under"><p className="help">{T.chordHelp}</p><a className="link" href={href('chordsPage')}>{L.chordsPage.link}</a></div>
                : (
                  <div className="drawer">
                    <div className="grid12" role="group" aria-label={T.root}>
                      {ROOTS.map((r, i) => <button key={r} aria-pressed={chord?.root === i} onClick={() => pickChord(r, chord?.quality ?? '')}>{show(r)}</button>)}
                    </div>
                    <div className="grid8" role="group" aria-label={T.quality}>
                      {QUALITIES.map((q) => <button key={q} aria-pressed={chord?.quality === q} onClick={() => pickChord(ROOTS[chord?.root ?? 0], q)}>{{ '': T.major, m: T.minor }[q] ?? q}</button>)}
                    </div>
                    <div className="tools">
                      <button disabled={playing || !chord} onClick={() => onPreview(list[ci])}><Volume2 aria-hidden="true" />{T.listen}</button>
                      <button disabled={list.length >= 64} onClick={() => write([...list.slice(0, ci + 1), ...list.slice(ci)], ci + 1)}><Copy aria-hidden="true" />{T.repeat}</button>
                      <button onClick={() => write(list.filter((_, i) => i !== ci), ci - 1)}><Trash2 aria-hidden="true" />{T.remove}</button>
                      <button className="done" onClick={() => setChordAt(null)}>{T.done}</button>
                    </div>
                  </div>
                )}
            </>
          )}
          {mode === 'text' && (
            <>
              <textarea id="chords" aria-label={T.typeLabel} rows={3} value={part.chords} maxLength={600} autoComplete="off" autoCapitalize="off" spellCheck="false"
                onChange={(e) => onChords(e.target.value.replace(/\n/g, ' '))} />
              <p className="help">{T.typeHelp}</p>
            </>
          )}
          {mode === 'ready' && (
            <div className="ready">
              {PROGRESSIONS.map((chords, i) => (
                <button key={chords} onClick={() => {
                  onUndoable(`${part.name}: ${L.progressions[i]}.`);
                  onChords(inNotation(chords, notation));
                  setChordAt(null);
                  setMode('tap');
                }}><strong>{L.progressions[i]}</strong><span>{inNotation(chords, notation)}</span></button>
              ))}
            </div>
          )}
          {unknown.length > 0 && <p className="help error">{T.unknown(unknown.join(', '))}</p>}

          <div className="blockhead second">
            <h3>{T.rhythm}</h3>
            <button className="link" onClick={onRhythms}>{T.ready}</button>
          </div>
          <div className="lane edit">
            <div className="strings">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</div>
            {steps.map((s, i) => (
              <button key={i} className={`step ${s.dir} len${s.len}`} aria-pressed={i === si}
                aria-label={`${T.stroke} ${i + 1}: ${L.dirs[s.dir]}`} onClick={() => setStepAt(i === si ? null : i)}>
                <Stroke dir={s.dir} /><b>{labels[i]}</b>
              </button>
            ))}
          </div>
          {step === null
            ? (
              <div className="under">
                <p className="help">{T.strokeHelp(beats.toLocaleString(lang), beats === 1)}</p>
                <button className="link" disabled={steps.length >= MAX_STEPS} onClick={addStep}>{T.addStroke}</button>
              </div>
            )
            : (
              <div className="drawer">
                <div className="grid4" role="group" aria-label={T.strokeType}>
                  {Object.entries(L.dirs).map(([d, name]) => (
                    <button key={d} aria-pressed={step.dir === d} onClick={() => editStep({ dir: d })}><Stroke dir={d} />{name}</button>
                  ))}
                </div>
                <div className="tools">
                  <label htmlFor="len">{T.length}</label>
                  <select id="len" value={step.len} onChange={(e) => editStep({ len: +e.target.value })}>
                    {lengths().map(([n, name]) => <option key={n} value={n}>{name}</option>)}
                    {!lengths().some(([n]) => n === step.len) && <option value={step.len}>{step.len}/16</option>}
                  </select>
                  <button disabled={steps.length >= MAX_STEPS} onClick={addStep}><Plus aria-hidden="true" />{T.add}</button>
                  <button disabled={steps.length < 2} onClick={() => { setSteps(steps.filter((_, i) => i !== si)); setStepAt(null); }}><Trash2 aria-hidden="true" />{T.remove}</button>
                  <button className="done" onClick={() => setStepAt(null)}>{T.done}</button>
                </div>
              </div>
            )}
        </div>
      </div>
    </section>
  );
}
