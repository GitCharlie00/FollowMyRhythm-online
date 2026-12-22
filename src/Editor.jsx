import { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Minus, Plus, Trash2, Volume2 } from 'lucide-react';
import { QUALITIES, ROOTS, chordName, getChord, parseChords } from './chords.js';
import { DIRS, LENGTHS, MAX_PARTS, MAX_STEPS, PROGRESSIONS, countLabels, totalUnits } from './song.js';
import { Diagram, Stroke } from './Glyphs.jsx';

const MODES = [['tap', 'Tocca'], ['text', 'Scrivi'], ['ready', 'Giri pronti']];

/** Editor della canzone: i comandi di un accordo o di una pennata compaiono solo quando la tocchi. */
export default function Editor({
  song, cur, notation, playing, onPart, onChords, onSelectPart, onAddPart, onMovePart, onRemovePart,
  onTitle, onShiftKey, onSave, onUndoable, onPreview, onRhythms,
}) {
  const [mode, setMode] = useState('tap');
  const [chordAt, setChordAt] = useState(null);
  const [stepAt, setStepAt] = useState(null);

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
            <label htmlFor="title">Stai modificando</label>
            <input id="title" className="bigtitle" value={song.title} maxLength={80} placeholder="Titolo" autoComplete="off" onChange={(e) => onTitle(e.target.value)} />
          </div>
          <div className="key" role="group" aria-label="Tonalità di tutta la canzone">
            <button aria-label="Abbassa di mezzo tono" onClick={() => onShiftKey(-1)}><Minus /></button>
            <span>Tonalità</span>
            <button aria-label="Alza di mezzo tono" onClick={() => onShiftKey(1)}><Plus /></button>
          </div>
          <button className="save" onClick={onSave}>Salva la canzone</button>
        </div>

        <div className="tabs" role="group" aria-label="Parti della canzone">
          {song.parts.map((p, i) => (
            <button key={i} aria-pressed={i === cur} onClick={() => onSelectPart(i)}>{p.name || `Parte ${i + 1}`}</button>
          ))}
          <button className="addpart" disabled={song.parts.length >= MAX_PARTS} onClick={onAddPart}><Plus aria-hidden="true" />Parte</button>
        </div>

        <div className="sheet">
          {song.parts.length > 1 && (
            <div className="parthead">
              <input id="partName" aria-label="Nome della parte" value={part.name} maxLength={30} autoComplete="off" onChange={(e) => onPart({ name: e.target.value })} />
              <button aria-label="Sposta questa parte prima" disabled={cur === 0} onClick={() => onMovePart(-1)}><ChevronLeft /></button>
              <button aria-label="Sposta questa parte dopo" disabled={cur === song.parts.length - 1} onClick={() => onMovePart(1)}><ChevronRight /></button>
              <button aria-label="Elimina questa parte" onClick={onRemovePart}><Trash2 /></button>
            </div>
          )}

          <div className="blockhead">
            <h3>Accordi</h3>
            <div className="modes" role="group" aria-label="Come inserire gli accordi">
              {MODES.map(([id, name]) => <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>)}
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
                <button className="plus" aria-label="Aggiungi un accordo" disabled={list.length >= 64} onClick={addChord}><Plus /></button>
              </div>
              {ci === null
                ? <p className="help">Tocca un accordo per cambiarlo. Ognuno dura un giro di ritmo.</p>
                : (
                  <div className="drawer">
                    <div className="grid12" role="group" aria-label="Nota">
                      {ROOTS.map((r, i) => <button key={r} aria-pressed={chord?.root === i} onClick={() => pickChord(r, chord?.quality ?? '')}>{show(r)}</button>)}
                    </div>
                    <div className="grid8" role="group" aria-label="Tipo di accordo">
                      {QUALITIES.map(([q, name]) => <button key={q} aria-pressed={chord?.quality === q} onClick={() => pickChord(ROOTS[chord?.root ?? 0], q)}>{name}</button>)}
                    </div>
                    <div className="tools">
                      <button disabled={playing || !chord} onClick={() => onPreview(list[ci])}><Volume2 aria-hidden="true" />Ascolta</button>
                      <button disabled={list.length >= 64} onClick={() => write([...list.slice(0, ci + 1), ...list.slice(ci)], ci + 1)}><Copy aria-hidden="true" />Ripeti</button>
                      <button onClick={() => write(list.filter((_, i) => i !== ci), ci - 1)}><Trash2 aria-hidden="true" />Togli</button>
                      <button className="done" onClick={() => setChordAt(null)}>Fatto</button>
                    </div>
                  </div>
                )}
            </>
          )}
          {mode === 'text' && (
            <>
              <textarea id="chords" aria-label="Accordi separati da uno spazio" rows={3} value={part.chords} maxLength={600} autoComplete="off" autoCapitalize="off" spellCheck="false"
                onChange={(e) => onChords(e.target.value.replace(/\n/g, ' '))} />
              <p className="help">Separali con uno spazio, per esempio: SOL SIm RE7 LAsus4.</p>
            </>
          )}
          {mode === 'ready' && (
            <div className="ready">
              {PROGRESSIONS.map((p) => (
                <button key={p.name} onClick={() => {
                  onUndoable(`${part.name}: ${p.name}.`);
                  onChords(p.chords.split(' ').map(show).join(' '));
                  setChordAt(null);
                  setMode('tap');
                }}><strong>{p.name}</strong><span>{p.chords.split(' ').map(show).join(' ')}</span></button>
              ))}
            </div>
          )}
          {unknown.length > 0 && <p className="help error">Non riconosco {unknown.join(', ')}: non si sentirà finché non lo cambi.</p>}

          <div className="blockhead second">
            <h3>Ritmo</h3>
            <button className="link" onClick={onRhythms}>Scegli tra i ritmi pronti</button>
          </div>
          <div className="lane edit">
            <div className="strings">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</div>
            {steps.map((s, i) => (
              <button key={i} className={`step ${s.dir}`} style={{ flexGrow: s.len }} aria-pressed={i === si}
                aria-label={`Pennata ${i + 1}: ${DIRS[s.dir]}`} onClick={() => setStepAt(i === si ? null : i)}>
                <Stroke dir={s.dir} /><b>{labels[i]}</b>
              </button>
            ))}
          </div>
          {step === null
            ? (
              <div className="under">
                <p className="help">Tocca una freccia per cambiarla. Il giro dura {beats.toLocaleString('it')} {beats === 1 ? 'tempo' : 'tempi'}.</p>
                <button className="link" disabled={steps.length >= MAX_STEPS} onClick={addStep}>Aggiungi una pennata</button>
              </div>
            )
            : (
              <div className="drawer">
                <div className="grid4" role="group" aria-label="Tipo di pennata">
                  {Object.entries(DIRS).map(([d, name]) => (
                    <button key={d} aria-pressed={step.dir === d} onClick={() => editStep({ dir: d })}><Stroke dir={d} />{name}</button>
                  ))}
                </div>
                <div className="tools">
                  <label htmlFor="len">Durata</label>
                  <select id="len" value={step.len} onChange={(e) => editStep({ len: +e.target.value })}>
                    {LENGTHS.map(([n, name]) => <option key={n} value={n}>{name}</option>)}
                    {!LENGTHS.some(([n]) => n === step.len) && <option value={step.len}>{step.len}/16</option>}
                  </select>
                  <button disabled={steps.length >= MAX_STEPS} onClick={addStep}><Plus aria-hidden="true" />Aggiungi</button>
                  <button disabled={steps.length < 2} onClick={() => { setSteps(steps.filter((_, i) => i !== si)); setStepAt(null); }}><Trash2 aria-hidden="true" />Togli</button>
                  <button className="done" onClick={() => setStepAt(null)}>Fatto</button>
                </div>
              </div>
            )}
        </div>
      </div>
    </section>
  );
}
