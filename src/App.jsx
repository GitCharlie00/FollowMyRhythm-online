import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, Share2, Trash2 } from 'lucide-react';
import { chordName, getChord, parseChords } from './chords.js';
import { createEngine } from './engine.js';
import {
  BPM_MAX, BPM_MIN, DEFAULT_SONG, DIRS, LENGTHS, MAX_STEPS, PROGRESSIONS, RHYTHMS,
  clampBpm, cleanSong, countLabels, fromOldVersion, songFromHash, songToHash, stepsCode, totalUnits,
} from './song.js';

const KEY = 'followmyrhythm-online';
const REST = { step: -1, chord: 0, count: 0, tick: 0 };

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function boot() {
  const stored = readJson(KEY);
  const old = stored ? null : fromOldVersion(readJson('followmyrhythm'));
  const mine = cleanSong(stored?.song);
  const linked = songFromHash(location.hash);
  const list = Array.isArray(stored?.saved) ? stored.saved.map(cleanSong).filter(Boolean) : [];
  return {
    song: linked || mine || old || DEFAULT_SONG,
    saved: old ? [old] : list,
    notation: stored?.notation === 'en' ? 'en' : 'it',
    clickOn: stored?.clickOn !== false,
    guitarOn: stored?.guitarOn !== false,
    replaced: linked && mine ? mine : null,
    linked: Boolean(linked),
  };
}

function Stroke({ dir }) {
  const path = {
    D: 'M12 3v17M5 13l7 7 7-7',
    U: 'M12 21V4M5 11l7-7 7 7',
    X: 'M6 6l12 12M18 6L6 18',
    R: 'M9 12h6',
  }[dir];
  return <svg className="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>;
}

function Diagram({ name }) {
  const chord = getChord(name);
  if (!chord) return null;
  const pressed = chord.frets.filter((f) => f > 0);
  const base = Math.max(...pressed) <= 4 ? 1 : Math.min(...pressed);
  const X = (i) => 16 + i * 12;
  return (
    <svg className="diagram" viewBox="0 0 92 84" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((r) => (
        <path key={r} d={`M16 ${16 + r * 16}H76`} strokeWidth={r === 0 && base === 1 ? 4 : 1.2} />
      ))}
      {chord.frets.map((f, i) => (
        <g key={i}>
          <path d={`M${X(i)} 16V80`} strokeWidth="1.2" />
          {f === null && <path d={`M${X(i) - 3} 5l6 6m0-6l-6 6`} strokeWidth="1.6" />}
          {f === 0 && <circle cx={X(i)} cy="8" r="3" fill="none" strokeWidth="1.6" />}
          {f > 0 && <circle cx={X(i)} cy={24 + (f - base) * 16} r="5" stroke="none" fill="currentColor" />}
        </g>
      ))}
      {base > 1 && <text x="80" y="28">{base}</text>}
    </svg>
  );
}

function MiniRhythm({ steps }) {
  return (
    <span className="mini">
      {steps.map((s, i) => <span key={i} style={{ flexGrow: s.len }}><Stroke dir={s.dir} /></span>)}
    </span>
  );
}

const describe = (steps) => steps.map((s) => DIRS[s.dir].toLowerCase()).join(', ');

export default function App() {
  const [first] = useState(boot);
  const [song, setSong] = useState(first.song);
  const [saved, setSaved] = useState(first.saved);
  const [notation, setNotation] = useState(first.notation);
  const [clickOn, setClickOn] = useState(first.clickOn);
  const [guitarOn, setGuitarOn] = useState(first.guitarOn);
  const [ramp, setRamp] = useState(0); // velocità di arrivo; 0 = spento
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState(REST);
  const [selected, setSelected] = useState(0);
  const [shareUrl, setShareUrl] = useState('');
  const [toast, setToast] = useState(() => (first.linked
    ? { text: `Hai aperto “${first.song.title || 'un ritmo'}” da un link.`, restore: first.replaced } : null));

  const typed = parseChords(song.chords);
  const chords = typed.length ? typed : ['DO'];
  const unknown = [...new Set(chords.filter((c) => !getChord(c)))];
  const { steps, bpm } = song;
  const labels = countLabels(steps);
  const now = live.chord % chords.length;
  const after = (now + 1) % chords.length;
  const sel = Math.min(selected, steps.length - 1);
  const beats = totalUnits(steps) / 4;

  /* ---------- motore ---------- */
  const stateRef = useRef(null);
  const engineRef = useRef(null);
  const startBpm = useRef(null);
  const lockRef = useRef(null);
  useEffect(() => { stateRef.current = { steps, chords, bpm, clickOn, guitarOn, ramp }; });
  useEffect(() => {
    const engine = createEngine(() => stateRef.current, (e) => {
      if (e.count) { setLive((l) => ({ ...l, count: e.count, step: -1 })); return; }
      setLive((l) => ({ step: e.step, chord: e.chord, count: 0, tick: l.tick + 1 }));
      setSong((s) => (startBpm.current !== null && s.bpm !== e.bpm && stateRef.current.ramp ? { ...s, bpm: e.bpm } : s));
    });
    engineRef.current = engine;
    return () => engine.stop();
  }, []);

  const lock = () => navigator.wakeLock?.request('screen').then((l) => { lockRef.current = l; }, () => {});
  const stop = useCallback(() => {
    engineRef.current.stop();
    lockRef.current?.release().catch(() => {});
    lockRef.current = null;
    setPlaying(false);
    setLive((l) => ({ ...REST, chord: l.chord }));
    // Dopo l'allenamento progressivo si riparte dalla velocità scelta.
    const back = startBpm.current;
    startBpm.current = null;
    if (back !== null) setSong((s) => ({ ...s, bpm: back }));
  }, []);
  const toggle = useCallback(() => {
    if (playing) { stop(); return; }
    startBpm.current = stateRef.current.bpm;
    engineRef.current.start();
    lock();
    setPlaying(true);
  }, [playing, stop]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.target.closest?.('input,select,button,a,summary')) return;
      e.preventDefault();
      toggle();
    };
    const onVisible = () => { if (playing && !document.hidden) lock(); };
    addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [toggle, playing]);

  /* ---------- brano ---------- */
  useEffect(() => {
    if (playing && ramp) return; // la velocità sta salendo da sola: non è da salvare
    try { localStorage.setItem(KEY, JSON.stringify({ song, saved, notation, clickOn, guitarOn })); } catch { /* memoria non disponibile */ }
  }, [song, saved, notation, clickOn, guitarOn, playing, ramp]);

  const patch = (change) => setSong((s) => ({ ...s, ...change }));
  const goTo = (i) => {
    engineRef.current?.goTo(i);
    setLive((l) => ({ ...l, chord: i }));
  };
  const changeBpm = (n) => {
    const value = clampBpm(n);
    engineRef.current?.setBpm(value);
    if (startBpm.current !== null) startBpm.current = value;
    patch({ bpm: value });
  };
  const load = useCallback((next, text) => {
    stop();
    setToast({ text, restore: stateRef.current.song });
    setSong(next);
    setSelected(0);
    engineRef.current.goTo(0);
    setLive(REST);
  }, [stop]);
  useEffect(() => { stateRef.current.song = song; });

  useEffect(() => {
    const clear = () => history.replaceState(null, '', location.pathname + location.search);
    if (songFromHash(location.hash)) clear();
    const onHash = () => {
      const linked = songFromHash(location.hash);
      if (!linked) return;
      clear();
      load(linked, `Hai aperto “${linked.title || 'un ritmo'}” da un link.`);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 9000);
    return () => clearTimeout(id);
  }, [toast]);

  const undo = () => {
    if (toast.restoreSaved) setSaved(toast.restoreSaved);
    if (toast.restore) { stop(); setSong(toast.restore); goTo(0); }
    setToast(null);
  };

  const taps = useRef([]);
  const tap = () => {
    const t = performance.now();
    if (t - (taps.current.at(-1) ?? -1e9) > 2000) taps.current = [];
    taps.current = [...taps.current, t].slice(-5);
    const n = taps.current.length;
    if (n > 1) changeBpm(60000 * (n - 1) / (t - taps.current[0]));
  };

  const editStep = (change) => patch({ steps: steps.map((s, i) => (i === sel ? { ...s, ...change } : s)) });
  const addStep = () => {
    patch({ steps: [...steps, { dir: steps.at(-1).dir === 'D' ? 'U' : 'D', len: 2 }] });
    setSelected(steps.length);
  };
  const removeStep = () => {
    patch({ steps: steps.filter((_, i) => i !== sel) });
    setSelected(Math.max(0, sel - 1));
  };

  const save = () => {
    const title = song.title.trim() || 'Senza titolo';
    const copy = { ...song, title };
    patch({ title });
    setToast({ text: `“${title}” salvato su questo dispositivo.`, restoreSaved: saved });
    setSaved([copy, ...saved.filter((s) => s.title !== title)]);
  };
  const remove = (item) => {
    setToast({ text: `“${item.title}” eliminato.`, restoreSaved: saved });
    setSaved(saved.filter((s) => s !== item));
  };

  const share = async () => {
    const url = location.href.split('#')[0] + songToHash({ ...song, bpm: startBpm.current ?? bpm });
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: song.title || 'FollowMyRhythm', url }); return; } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setToast({ text: 'Link copiato: chi lo apre trova accordi, ritmo e velocità.' });
    } catch { setShareUrl(url); }
  };

  const show = (c) => chordName(c, notation);
  const rampOptions = [20, 40, 60].map((n) => Math.min(BPM_MAX, (Math.round(bpm / 5) * 5) + n));

  return (
    <>
      <header className="top">
        <a className="brand" href="./">FollowMyRhythm</a>
        <div className="notation" role="group" aria-label="Nomi degli accordi">
          <button aria-pressed={notation === 'it'} onClick={() => setNotation('it')}>DO RE MI</button>
          <button aria-pressed={notation === 'en'} onClick={() => setNotation('en')}>C D E</button>
        </div>
        <button className="share" onClick={share}><Share2 aria-hidden="true" /><span>Condividi</span></button>
      </header>

      <main>
        <section className="stage">
          <div className="wrap">
            <div className="intro">
              <h1>La ritmica della chitarra, una pennata alla volta</h1>
              <p>{song.title || 'Senza titolo'}</p>
            </div>

            {shareUrl && (
              <label className="sharebox">Copia questo link
                <input id="shareUrl" readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
              </label>
            )}

            <div className="chords">
              <div className="current">
                <div><small>Adesso</small><strong>{show(chords[now])}</strong></div>
                <Diagram name={chords[now]} />
              </div>
              <div className="following">
                <div><small>Poi</small><strong>{show(chords[after])}</strong></div>
                <Diagram name={chords[after]} />
              </div>
            </div>

            <div className="lane" role="img" aria-label={`Ritmo: ${describe(steps)}`}>
              <div className={live.step >= 0 && steps[live.step]?.dir !== 'R' ? 'strings ring' : 'strings'} key={live.tick}>
                {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}
              </div>
              {steps.map((s, i) => (
                <div key={i} className={`step ${s.dir} ${playing && i === live.step ? 'on' : ''}`} style={{ flexGrow: s.len }}>
                  <Stroke dir={s.dir} /><b>{labels[i]}</b>
                </div>
              ))}
              {live.count > 0 && <div className="count"><strong>{live.count}</strong><span>Preparati</span></div>}
            </div>

            <div className="progression" aria-label="Successione degli accordi">
              {chords.map((c, i) => (
                <button key={i} className={getChord(c) ? '' : 'bad'} aria-current={i === now} onClick={() => goTo(i)}>{show(c)}</button>
              ))}
            </div>

            <div className="transport">
              <button className="play" onClick={toggle}>
                {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? 'Pausa' : 'Suona'}
              </button>
              <div className="tempo">
                <button aria-label="Rallenta di 5" onClick={() => changeBpm(bpm - 5)}><Minus /></button>
                <output htmlFor="bpm"><strong>{bpm}</strong> bpm</output>
                <button aria-label="Accelera di 5" onClick={() => changeBpm(bpm + 5)}><Plus /></button>
                <input id="bpm" type="range" min={BPM_MIN} max={BPM_MAX} value={bpm} aria-label="Velocità" onChange={(e) => changeBpm(+e.target.value)} />
                <button onClick={tap} title="Tocca a tempo per impostare la velocità">Batti il tempo</button>
              </div>
              <div className="options">
                <label><input id="clickOn" type="checkbox" checked={clickOn} onChange={(e) => setClickOn(e.target.checked)} />Metronomo</label>
                <label><input id="guitarOn" type="checkbox" checked={guitarOn} onChange={(e) => setGuitarOn(e.target.checked)} />Chitarra</label>
                <label><input id="ramp" type="checkbox" checked={ramp > 0} onChange={(e) => setRamp(e.target.checked ? rampOptions[0] : 0)} />
                  {ramp ? `Accelera fino a ${ramp}` : 'Accelera a ogni giro'}</label>
                {ramp > 0 && !playing && (
                  <select id="rampTo" aria-label="Velocità di arrivo" value={ramp} onChange={(e) => setRamp(+e.target.value)}>
                    {[...new Set([ramp, ...rampOptions])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} bpm</option>)}
                  </select>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="rhythms">
          <div className="wrap">
            <h2>Scegli un ritmo</h2>
            <div className="cards">
              {RHYTHMS.map((r) => (
                <button key={r.name} aria-pressed={stepsCode(r.steps) === stepsCode(steps)}
                  onClick={() => load({ ...song, steps: r.steps, bpm: r.bpm }, `Ritmo: ${r.name}, ${r.bpm} bpm.`)}>
                  <MiniRhythm steps={r.steps} />
                  <strong>{r.name}</strong><span>{r.note}, {r.bpm} bpm</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="build">
          <div className="wrap">
            <h2>Metti gli accordi della tua canzone</h2>
            <div className="columns">
              <div>
                <label htmlFor="title">Titolo</label>
                <input id="title" value={song.title} maxLength={80} autoComplete="off" onChange={(e) => patch({ title: e.target.value })} />
                <label htmlFor="chords">Accordi, separati da uno spazio</label>
                <input id="chords" value={song.chords} maxLength={600} autoComplete="off" autoCapitalize="off" spellCheck="false"
                  aria-describedby="chordsHelp" onChange={(e) => { patch({ chords: e.target.value }); goTo(0); }} />
                <p id="chordsHelp" className={unknown.length ? 'help error' : 'help'}>
                  {unknown.length
                    ? `Non riconosco ${unknown.join(', ')}. Prova con forme come SOL, SIm, RE7, FA#m7, LAsus4.`
                    : 'Ogni accordo dura un giro di ritmo. Per tenerlo due giri, scrivilo due volte.'}
                </p>
                <p className="lead">Oppure parti da un giro pronto</p>
                <div className="chips">
                  {PROGRESSIONS.map((p) => (
                    <button key={p.name} onClick={() => load({ ...song, title: p.name, chords: p.chords }, `Accordi: ${p.name}.`)}>{p.name}</button>
                  ))}
                </div>
              </div>

              <div>
                <p className="lead">Ritocca il ritmo: tocca una pennata per cambiarla</p>
                <div className="editor">
                  {steps.map((s, i) => (
                    <button key={i} aria-pressed={i === sel} aria-label={`Pennata ${i + 1}: ${DIRS[s.dir]}`} onClick={() => setSelected(i)}>
                      <Stroke dir={s.dir} /><small>{labels[i] || '·'}</small>
                    </button>
                  ))}
                  <button className="add" aria-label="Aggiungi una pennata" disabled={steps.length >= MAX_STEPS} onClick={addStep}><Plus /></button>
                </div>
                <div className="chips" role="group" aria-label={`Tipo della pennata ${sel + 1}`}>
                  {Object.entries(DIRS).map(([d, name]) => (
                    <button key={d} aria-pressed={steps[sel].dir === d} onClick={() => editStep({ dir: d })}>{name}</button>
                  ))}
                </div>
                <div className="row">
                  <select id="len" aria-label={`Durata della pennata ${sel + 1}`} value={steps[sel].len} onChange={(e) => editStep({ len: +e.target.value })}>
                    {LENGTHS.map(([n, name]) => <option key={n} value={n}>{name}</option>)}
                    {!LENGTHS.some(([n]) => n === steps[sel].len) && <option value={steps[sel].len}>{steps[sel].len}/16</option>}
                  </select>
                  <button disabled={steps.length < 2} onClick={removeStep}><Trash2 aria-hidden="true" />Togli</button>
                  <span>Il giro dura {beats.toLocaleString('it')} {beats === 1 ? 'tempo' : 'tempi'}</span>
                </div>
              </div>
            </div>

            <div className="saved">
              <button className="save" onClick={save}>Salva il brano</button>
              {saved.length === 0 && <p>I brani salvati compaiono qui e restano su questo dispositivo.</p>}
              <ul>
                {saved.map((s) => (
                  <li key={s.title}>
                    <button onClick={() => load(s, `Aperto “${s.title}”.`)}>{s.title}</button>
                    <button aria-label={`Elimina ${s.title}`} onClick={() => remove(s)}><Trash2 /></button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="how">
          <div className="wrap">
            <h2>Come esercitarsi</h2>
            <dl>
              <div><dt>Parti lento</dt><dd>Scendi finché non sbagli più, anche a 50 bpm. Poi attiva “Accelera a ogni giro”: sale di 5 bpm per volta.</dd></div>
              <div><dt>Non fermare il polso</dt><dd>La mano va su e giù anche nelle pause. Conta ad alta voce i numeri e le “e” sotto le frecce.</dd></div>
              <div><dt>Mandalo a chi suona con te</dt><dd>“Condividi” crea un link con accordi, ritmo e velocità. Comodo per allievi, cori e gruppi.</dd></div>
            </dl>
            <p>Su iPhone non senti nulla? Disattiva la modalità silenziosa. Dal computer, la barra spaziatrice avvia e ferma.</p>
          </div>
        </section>
      </main>

      <footer><div className="wrap">Gratis, senza registrazione e senza pubblicità. I tuoi brani restano nel tuo browser.</div></footer>

      <div className="toast" role="status">
        {toast && <p>{toast.text}{(toast.restore || toast.restoreSaved) && <button onClick={undo}>Annulla</button>}</p>}
      </div>
    </>
  );
}
