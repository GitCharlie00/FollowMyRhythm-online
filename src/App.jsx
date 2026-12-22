import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, Share2, Trash2, Upload, X } from 'lucide-react';
import { getChord, chordName, parseChords, transpose } from './chords.js';
import { DONATE_URL } from './config.js';
import { createEngine } from './engine.js';
import Editor from './Editor.jsx';
import { Diagram, Stroke } from './Glyphs.jsx';
import ImportDialog from './ImportDialog.jsx';
import { L, LANGS, href, lang } from './i18n/index.js';
import { Footer, MiniRhythm, Support, TopBar } from './Site.jsx';
import {
  BPM_MAX, BPM_MIN, LEVELS, RHYTHMS,
  builtInSongs, clampBpm, cleanSong, countLabels, localizeBuiltIn, songBars, songFromHash, songToHash, stepsCode,
} from './song.js';

const KEY = 'followmyrhythm-online';
const LANG_KEY = `${KEY}-lingua`; // ha già chiuso l'avviso sulla lingua
const COFFEE_KEY = `${KEY}-caffe`; // minuti suonati, oppure "visto"
const COFFEE_AFTER = 10; // minuti
const REST = { step: -1, chord: 0, count: 0, tick: 0 };

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

// La versione 3.0 recuperava da sola il brano di esempio della prima app: qui lo si scarta.
const OLD_EXAMPLE = 'SOL SIm DO RE SOL DO SOL RE DO SOL';
const keep = (song) => (song && !(song.title.startsWith('Alzo gli occhi') && song.parts[0].chords === OLD_EXAMPLE) ? song : null);

const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memoria non disponibile */ } };

/** La lingua del browser, se il sito c'è anche in quella e non è già questa. */
function betterLang() {
  const wanted = navigator.languages?.map((l) => l.slice(0, 2).toLowerCase()).find((l) => Object.hasOwn(LANGS, l));
  return wanted && wanted !== lang && !readJson(LANG_KEY) ? wanted : null;
}

function boot() {
  // Durante la generazione delle pagine statiche non c'è un browser.
  const server = import.meta.env.SSR;
  const stored = server ? null : readJson(KEY);
  const mine = localizeBuiltIn(keep(cleanSong(stored?.song)));
  const linked = server ? null : songFromHash(location.hash);
  const list = Array.isArray(stored?.saved) ? stored.saved.map(cleanSong).filter(keep) : [];
  return {
    song: linked || mine || builtInSongs()[0],
    saved: list,
    names: ['it', 'en'].includes(stored?.names) ? stored.names : stored?.notation === 'en' ? 'en' : null,
    clickOn: stored?.clickOn !== false,
    guitarOn: stored?.guitarOn !== false,
    replaced: linked && mine ? mine : null,
    linked: Boolean(linked),
    offerLang: server ? null : betterLang(),
  };
}

const describe = (steps) => steps.map((s) => L.dirs[s.dir].toLowerCase()).join(', ');

export default function App() {
  const [first] = useState(boot);
  const [song, setSong] = useState(first.song);
  const [saved, setSaved] = useState(first.saved);
  const [names, setNames] = useState(first.names); // null = quelli abituali nella lingua
  const notation = names ?? L.notation;
  const [offerLang, setOfferLang] = useState(first.offerLang);
  const [clickOn, setClickOn] = useState(first.clickOn);
  const [guitarOn, setGuitarOn] = useState(first.guitarOn);
  const [ramp, setRamp] = useState(0); // velocità di arrivo; 0 = spento
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState(REST);
  const [partIndex, setPartIndex] = useState(0);
  const [loopPart, setLoopPart] = useState(false);
  const [level, setLevel] = useState('');
  const [importing, setImporting] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [toast, setToast] = useState(() => (first.linked
    ? { text: L.opened(first.song.title || L.aRhythm), restore: first.replaced } : null));

  const { bpm } = song;
  const cur = Math.min(partIndex, song.parts.length - 1);
  const part = song.parts[cur];
  const { steps } = part;

  const bars = songBars(song);
  const firstOf = (i) => song.parts.slice(0, i).reduce((n, p) => n + parseChords(p.chords).length, 0);
  // Una parte ancora vuota non si può ripetere: in quel caso si suona tutto.
  const looping = loopPart && song.parts.length > 1 && bars.some((b) => b.part === cur);
  const from = looping ? firstOf(cur) : 0;
  const to = looping ? from + parseChords(part.chords).length : bars.length;
  const now = live.chord % bars.length;
  const after = now + 1 >= to || now + 1 < from ? from : now + 1;
  const laneSteps = playing ? bars[now].steps : steps;
  const labels = countLabels(laneSteps);

  /* ---------- motore ---------- */
  const stateRef = useRef(null);
  const engineRef = useRef(null);
  const startBpm = useRef(null);
  const lockRef = useRef(null);
  const playedFrom = useRef(null);
  const [nudge, setNudge] = useState(false);
  useEffect(() => { stateRef.current = { bars, from, to, song, bpm, clickOn, guitarOn, ramp }; });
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
    // Una volta sola, a chi ha suonato davvero.
    if (playedFrom.current !== null) {
      const before = readJson(COFFEE_KEY);
      const minutes = (Number(before) || 0) + (performance.now() - playedFrom.current) / 60000;
      playedFrom.current = null;
      if (DONATE_URL && before !== 'visto') {
        store(COFFEE_KEY, minutes < COFFEE_AFTER ? minutes : 'visto');
        if (minutes >= COFFEE_AFTER) setNudge(true);
      }
    }
    // Dopo l'allenamento progressivo si riparte dalla velocità scelta.
    const back = startBpm.current;
    startBpm.current = null;
    if (back !== null) setSong((s) => ({ ...s, bpm: back }));
  }, []);
  const toggle = useCallback(() => {
    if (playing) { stop(); return; }
    startBpm.current = stateRef.current.bpm;
    playedFrom.current = performance.now();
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
    store(KEY, { song, saved, names, clickOn, guitarOn });
  }, [song, saved, names, clickOn, guitarOn, playing, ramp]);

  const patch = (change) => setSong((s) => ({ ...s, ...change }));
  const goTo = (i) => {
    engineRef.current?.goTo(i);
    setLive((l) => ({ ...l, chord: i }));
  };
  const patchPart = (change) => patch({ parts: song.parts.map((p, i) => (i === cur ? { ...p, ...change } : p)) });
  const selectPart = (i) => {
    setPartIndex(i);
    if (!playing || loopPart) goTo(Math.min(firstOf(i), bars.length - 1));
  };
  const offerUndo = (text) => setToast({ text, restore: song });
  const setChords = (chords, at = 0) => {
    patchPart({ chords });
    if (!playing) goTo(firstOf(cur) + at);
  };
  const setParts = (parts, index) => {
    if (playing) stop();
    patch({ parts });
    setPartIndex(index);
    const start = parts.slice(0, index).reduce((n, p) => n + parseChords(p.chords).length, 0);
    goTo(start);
  };
  const addPart = () => {
    const at = cur + 1;
    setParts([...song.parts.slice(0, at), { ...part, name: L.part(song.parts.length + 1) }, ...song.parts.slice(at)], at);
  };
  const removePart = () => {
    offerUndo(L.deleted(part.name));
    setParts(song.parts.filter((_, i) => i !== cur), Math.max(0, cur - 1));
  };
  const movePart = (by) => {
    const parts = [...song.parts];
    parts.splice(cur + by, 0, ...parts.splice(cur, 1));
    setParts(parts, cur + by);
  };
  const shiftKey = (n) => patch({
    parts: song.parts.map((p) => ({ ...p, chords: parseChords(p.chords).map((c) => transpose(c, n, notation)).join(' ') })),
  });
  const applyRhythm = (r) => {
    offerUndo(`${part.name}: ${L.rhythms[r.id][0]}.`);
    patchPart({ steps: r.steps });
    // Con più parti la velocità è della canzone, non del ritmo.
    if (song.parts.length === 1) changeBpm(r.bpm);
  };
  const rhythmEverywhere = () => {
    offerUndo(L.everywhereDone);
    patch({ parts: song.parts.map((p) => ({ ...p, steps })) });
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
    setPartIndex(0);
    engineRef.current.goTo(0);
    setLive(REST);
  }, [stop]);

  useEffect(() => {
    const clear = () => history.replaceState(null, '', location.pathname + location.search);
    if (songFromHash(location.hash)) clear();
    const onHash = () => {
      const linked = songFromHash(location.hash);
      if (!linked) return;
      clear();
      load(linked, L.opened(linked.title || L.aRhythm));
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
    if (toast.restore) { stop(); setSong(toast.restore); setPartIndex(0); goTo(0); }
    setToast(null);
  };

  // Tiene in vista l'accordo corrente senza muovere la pagina.
  const progressionRef = useRef(null);
  useEffect(() => {
    const row = progressionRef.current;
    const chip = row.querySelector('[aria-current=true]');
    if (chip) row.scrollTo({ left: chip.offsetLeft - row.clientWidth / 3 });
  }, [now]);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const row = progressionRef.current;
    const measure = () => setOverflow(row.scrollWidth > row.parentElement.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row.parentElement);
    return () => observer.disconnect();
  }, [song.parts, notation]);
  const slide = (way) => progressionRef.current.scrollBy({ left: way * progressionRef.current.clientWidth * 0.7, behavior: 'smooth' });
  const rhythmsRef = useRef(null);

  const taps = useRef([]);
  const tap = (e) => {
    const t = e.timeStamp;
    if (t - (taps.current.at(-1) ?? -1e9) > 2000) taps.current = [];
    taps.current = [...taps.current, t].slice(-5);
    const n = taps.current.length;
    if (n > 1) changeBpm(60000 * (n - 1) / (t - taps.current[0]));
  };

  const save = () => {
    const title = song.title.trim() || L.untitled;
    const copy = { ...song, title };
    patch({ title });
    setToast({ text: L.saved(title), restoreSaved: saved });
    setSaved([copy, ...saved.filter((s) => s.title !== title)]);
  };
  const remove = (item) => {
    setToast({ text: L.deleted(item.title), restoreSaved: saved });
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
      setToast({ text: L.linkCopied });
    } catch { setShareUrl(url); }
  };

  const show = (c) => chordName(c, notation);
  const rampOptions = [20, 40, 60].map((n) => Math.min(BPM_MAX, (Math.round(bpm / 5) * 5) + n));

  return (
    <>
      {offerLang && (
        <p className="offerlang" lang={offerLang}>
          <a href={href('home', offerLang)}>{LANGS[offerLang].suggest}</a>
          <button aria-label={LANGS[offerLang].imp.close} onClick={() => { store(LANG_KEY, true); setOfferLang(null); }}><X /></button>
        </p>
      )}
      <TopBar><button className="share" onClick={share}><Share2 aria-hidden="true" /><span>{L.share}</span></button></TopBar>

      <main>
        <section className="stage">
          <div className="wrap">
            <div className="intro">
              <h1>{L.h1}</h1>
              <p>{song.title || L.untitled}</p>
            </div>

            {shareUrl && (
              <label className="sharebox">{L.copyLink}
                <input id="shareUrl" readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
              </label>
            )}

            <div className="chords">
              <div className="current">
                <div><small>{L.now}</small><strong>{show(bars[now].chord)}</strong></div>
                <Diagram name={bars[now].chord} />
              </div>
              <div className="following">
                <div><small>{L.next}</small><strong>{show(bars[after].chord)}</strong></div>
                <Diagram name={bars[after].chord} />
              </div>
            </div>

            <div className="lane" role="img" aria-label={`${L.rhythmIs}: ${describe(laneSteps)}`}>
              <div className={live.step >= 0 && laneSteps[live.step]?.dir !== 'R' ? 'strings ring' : 'strings'} key={live.tick}>
                {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}
              </div>
              {laneSteps.map((s, i) => (
                <div key={i} className={`step ${s.dir} len${s.len} ${playing && i === live.step ? 'on' : ''}`}>
                  <Stroke dir={s.dir} /><b>{labels[i]}</b>
                </div>
              ))}
              {live.count > 0 && <div className="count"><strong>{live.count}</strong><span>{L.getReady}</span></div>}
            </div>

            <div className="track">
              {overflow && <button aria-label={L.prevChords} onClick={() => slide(-1)}><ChevronLeft /></button>}
              <div className="progression" ref={progressionRef} aria-label={L.progression}>
                {bars.map((b, i) => (
                  <Fragment key={i}>
                    {song.parts.length > 1 && b.part !== bars[i - 1]?.part && <span>{song.parts[b.part].name}</span>}
                    <button className={getChord(b.chord) ? '' : 'bad'} aria-current={i === now}
                      onClick={() => { setPartIndex(b.part); goTo(i); }}>{show(b.chord)}</button>
                  </Fragment>
                ))}
              </div>
              {overflow && <button aria-label={L.nextChords} onClick={() => slide(1)}><ChevronRight /></button>}
            </div>

            <div className="transport">
              <button className="play" onClick={toggle}>
                {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? L.pause : L.play}
              </button>
              <div className="tempo">
                <button aria-label={L.slower} onClick={() => changeBpm(bpm - 5)}><Minus /></button>
                <output htmlFor="bpm"><strong>{bpm}</strong> bpm</output>
                <button aria-label={L.faster} onClick={() => changeBpm(bpm + 5)}><Plus /></button>
                <input id="bpm" type="range" min={BPM_MIN} max={BPM_MAX} value={bpm} aria-label={L.speed} onChange={(e) => changeBpm(+e.target.value)} />
                <button onClick={tap} title={L.tapTitle}>{L.tap}</button>
              </div>
              <div className="options">
                <label><input id="clickOn" type="checkbox" checked={clickOn} onChange={(e) => setClickOn(e.target.checked)} />{L.metronome}</label>
                <label><input id="guitarOn" type="checkbox" checked={guitarOn} onChange={(e) => setGuitarOn(e.target.checked)} />{L.guitar}</label>
                <label><input id="ramp" type="checkbox" checked={ramp > 0} onChange={(e) => setRamp(e.target.checked ? rampOptions[0] : 0)} />
                  {ramp ? L.rampTo(ramp) : L.ramp}</label>
                {song.parts.length > 1 && (
                  <label><input id="loopPart" type="checkbox" checked={loopPart} onChange={(e) => setLoopPart(e.target.checked)} />{L.loop(part.name)}</label>
                )}
                <div className="notation" role="group" aria-label={L.notationLabel}>
                  <button aria-pressed={notation === 'it'} onClick={() => setNames('it')}>DO RE MI</button>
                  <button aria-pressed={notation === 'en'} onClick={() => setNames('en')}>C D E</button>
                </div>
                {ramp > 0 && !playing && (
                  <select id="rampTo" aria-label={L.target} value={ramp} onChange={(e) => setRamp(+e.target.value)}>
                    {[...new Set([ramp, ...rampOptions])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} bpm</option>)}
                  </select>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="songs">
          <div className="wrap">
            <h2>{L.chooseSong}</h2>
            <div className="cards">
              <button className="own" onClick={() => setImporting(true)}>
                <Upload aria-hidden="true" /><strong>{L.upload}</strong><span>{L.uploadHint}</span>
              </button>
              {builtInSongs().map((s, i) => (
                <button key={s.title} aria-pressed={s.title === song.title} onClick={() => load(s, L.loaded(s.title))}>
                  <strong>{s.title}</strong><span>{L.songs[i][1]}</span>
                  <span>{[...new Set(songBars(s).map((b) => show(b.chord)))].join(' ')}</span>
                </button>
              ))}
            </div>
            <div className="saved">
              {saved.length > 0 && <h3>{L.mySongs}</h3>}
              <ul>
                {saved.map((s) => (
                  <li key={s.title}>
                    <button onClick={() => load(s, L.loaded(s.title))}>{s.title}</button>
                    <button aria-label={L.remove1(s.title)} onClick={() => remove(s)}><Trash2 /></button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <Editor
          key={`${cur}/${song.parts.length}`} song={song} cur={cur} notation={notation} playing={playing}
          onPart={patchPart} onChords={setChords} onSelectPart={selectPart} onAddPart={addPart} onMovePart={movePart} onRemovePart={removePart}
          onTitle={(title) => patch({ title })} onShiftKey={shiftKey} onSave={save} onUndoable={offerUndo}
          onPreview={(name) => { if (!playing) engineRef.current.preview(name); }}
          onRhythms={() => rhythmsRef.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
        />

        <section className="rhythms" ref={rhythmsRef}>
          <div className="wrap">
            <h2>{song.parts.length > 1 ? L.chooseRhythmFor(part.name) : L.chooseRhythm}</h2>
            <div className="chips levels" role="group" aria-label={L.level}>
              <button aria-pressed={!level} onClick={() => setLevel('')}>{L.all}</button>
              {LEVELS.map((id) => <button key={id} aria-pressed={level === id} onClick={() => setLevel(id)}>{L.levels[id]}</button>)}
            </div>
            <div className="cards">
              {RHYTHMS.filter((r) => !level || r.level === level).map((r) => (
                <button key={r.id} aria-pressed={stepsCode(r.steps) === stepsCode(steps)} onClick={() => applyRhythm(r)}>
                  <MiniRhythm steps={r.steps} />
                  <strong>{L.rhythms[r.id][0]}</strong><span>{L.rhythms[r.id][1]}, {r.bpm} bpm</span>
                </button>
              ))}
            </div>
            <div className="under">
              {song.parts.length > 1 && <button className="everywhere" onClick={rhythmEverywhere}>{L.useEverywhere}</button>}
              <a className="link" href={href('rhythmsPage')}>{L.rhythmsPage.link}</a>
            </div>
          </div>
        </section>

        <section className="how">
          <div className="wrap">
            <h2>{L.how}</h2>
            <dl>{L.tips.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
            <p>{L.tipsNote}</p>
          </div>
        </section>
        <Support />
      </main>

      <Footer />

      {importing && (
        <ImportDialog steps={steps} onClose={() => setImporting(false)}
          onImport={(next) => { setImporting(false); load(next, L.imported(next.title)); }} />
      )}

      {nudge && !toast && (
        <div className="toast">
          <p>{L.donate.nudge}
            <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" onClick={() => setNudge(false)}>{L.donate.button}</a>
            <button onClick={() => setNudge(false)}>{L.donate.no}</button>
          </p>
        </div>
      )}
      <div className="toast" role="status">
        {toast && <p>{toast.text}{(toast.restore || toast.restoreSaved) && <button onClick={undo}>{L.undo}</button>}</p>}
      </div>
    </>
  );
}
