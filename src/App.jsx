import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Settings, X, Plus, Trash2 } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Accordi: frequenze delle 6 corde (Hz)                               */
/* ------------------------------------------------------------------ */
const CHORDS = {
  'DO':   [130.81, 164.81, 196.00, 261.63, 329.63, 523.25],
  'DO7':  [130.81, 164.81, 233.08, 261.63, 329.63, 466.16],
  'DOm':  [130.81, 155.56, 196.00, 261.63, 311.13, 466.16],
  'RE':   [146.83, 220.00, 293.66, 369.99, 440.00, 587.33],
  'REm':  [146.83, 220.00, 293.66, 349.23, 440.00, 587.33],
  'RE7':  [146.83, 220.00, 261.63, 293.66, 369.99, 440.00],
  'MI':   [82.41, 164.81, 207.65, 246.94, 329.63, 415.30],
  'MIm':  [82.41, 164.81, 196.00, 246.94, 329.63, 392.00],
  'MI7':  [82.41, 164.81, 207.65, 293.66, 329.63, 392.00],
  'FA':   [87.31, 130.81, 174.61, 220.00, 261.63, 349.23],
  'FAm':  [87.31, 130.81, 174.61, 207.65, 261.63, 349.23],
  'FA#m': [92.50, 138.59, 185.00, 220.00, 277.18, 369.99],
  'FA#m7':[92.50, 138.59, 164.81, 220.00, 277.18, 329.63],
  'SOL':  [98.00, 196.00, 246.94, 293.66, 392.00, 493.88],
  'SOLm': [98.00, 196.00, 233.08, 293.66, 392.00, 466.16],
  'SOL#m':[103.83, 207.65, 246.94, 311.13, 415.30, 493.88],
  'SOL7': [98.00, 196.00, 246.94, 293.66, 349.23, 392.00],
  'LA':   [110.00, 164.81, 220.00, 277.18, 329.63, 440.00],
  'LAm':  [110.00, 164.81, 220.00, 261.63, 329.63, 440.00],
  'LA7':  [110.00, 164.81, 196.00, 220.00, 277.18, 329.63],
  'SI':   [123.47, 185.00, 246.94, 311.13, 369.99, 493.88],
  'SIb':  [116.54, 174.61, 233.08, 293.66, 349.23, 466.16],
  'SIm':  [123.47, 185.00, 246.94, 293.66, 369.99, 493.88],
};
const CHORD_LOOKUP = {};
Object.keys(CHORDS).forEach((k) => { CHORD_LOOKUP[k.toLowerCase()] = k; });
const resolveChord = (name) => CHORD_LOOKUP[String(name).toLowerCase()] || null;

/* ------------------------------------------------------------------ */
/* Stato di default + persistenza                                      */
/* ------------------------------------------------------------------ */
const DEFAULTS = {
  title: 'Alzo gli occhi verso i monti',
  chords: 'SOL SIm DO RE SOL DO SOL RE DO SOL',
  bpm: 80,
  click: true,
  chordSound: true,
  pattern: [
    { direction: 'GIÙ', duration: 1,   beat: '1' },
    { direction: 'GIÙ', duration: 1,   beat: '2' },
    { direction: 'GIÙ', duration: 0.5, beat: '3' },
    { direction: 'SU',  duration: 0.5, beat: '&' },
    { direction: 'GIÙ', duration: 0.5, beat: '4' },
    { direction: 'SU',  duration: 0.5, beat: '&' },
  ],
};
const STORAGE_KEY = 'followmyrhythm';

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const merged = { ...DEFAULTS, ...saved };
    if (!Array.isArray(merged.pattern) || !merged.pattern.length) merged.pattern = DEFAULTS.pattern;
    return merged;
  } catch {
    return { ...DEFAULTS };
  }
}

const escapeSong = (chords) => {
  const list = chords.trim().split(/\s+/).filter(Boolean);
  return list.length ? list : ['SOL'];
};

export default function App() {
  const initialRef = useRef(null);
  if (initialRef.current === null) initialRef.current = loadState();
  const initial = initialRef.current;

  // --- Stato persistito (input controllati) ---
  const [title, setTitle] = useState(initial.title);
  const [chords, setChords] = useState(initial.chords);
  const [pattern, setPattern] = useState(initial.pattern);
  const [bpm, setBpm] = useState(initial.bpm);
  const [click, setClick] = useState(initial.click);
  const [chordSound, setChordSound] = useState(initial.chordSound);

  // --- Stato UI ---
  const [showSettings, setShowSettings] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [displayChord, setDisplayChord] = useState(0);
  const [countNum, setCountNum] = useState(0); // 0 = niente count-in

  const song = escapeSong(chords);

  // --- Mirror refs per il motore (accesso sincrono, niente stale closure) ---
  const bpmRef = useRef(bpm);
  const patternRef = useRef(pattern);
  const songRef = useRef(song);
  const clickRef = useRef(click);
  const chordSoundRef = useRef(chordSound);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { patternRef.current = pattern; }, [pattern]);
  useEffect(() => { songRef.current = song; });
  useEffect(() => { clickRef.current = click; }, [click]);
  useEffect(() => { chordSoundRef.current = chordSound; }, [chordSound]);

  // --- Persistenza ---
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, chords, pattern, bpm, click, chordSound }));
    } catch { /* storage non disponibile: ignora */ }
  }, [title, chords, pattern, bpm, click, chordSound]);

  /* ---------------- Motore audio + sequencer ---------------- */
  const ctxRef = useRef(null);
  const playingRef = useRef(false);
  const schedTimerRef = useRef(null);
  const rafRef = useRef(null);
  const nextTimeRef = useRef(0);
  const stepIdxRef = useRef(0);
  const chordIdxRef = useRef(0);
  const countRef = useRef(0);
  const queueRef = useRef([]);
  const wakeLockRef = useRef(null);

  const ensureAudio = useCallback(() => {
    if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    if (ctxRef.current.state === 'suspended') ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  const clickAt = useCallback((time, accent) => {
    if (!clickRef.current) return;
    const ctx = ctxRef.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = accent ? 1200 : 800;
    gain.gain.setValueAtTime(accent ? 0.3 : 0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
    osc.start(time);
    osc.stop(time + 0.06);
  }, []);

  const chordAt = useCallback((time, name, isDown) => {
    if (!chordSoundRef.current) return;
    const key = resolveChord(name);
    if (!key) return;
    const ctx = ctxRef.current;
    const freqs = CHORDS[key].slice();
    if (!isDown) freqs.reverse(); // pennata in su: dalle corde acute
    const dur = 0.55;
    const vol = 0.15 / freqs.length;
    freqs.forEach((f, i) => {
      const t = time + i * 0.012; // sfasamento = effetto strum
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.start(t);
      osc.stop(t + dur);
    });
  }, []);

  const schedule = useCallback(() => {
    const ctx = ctxRef.current;
    const spb = () => 60 / bpmRef.current;
    const lookahead = document.hidden ? 1.2 : 0.15;
    while (nextTimeRef.current < ctx.currentTime + lookahead) {
      const t = nextTimeRef.current;
      if (countRef.current > 0) {
        clickAt(t, countRef.current === 4);
        queueRef.current.push({ time: t, count: 5 - countRef.current });
        nextTimeRef.current += spb();
        countRef.current -= 1;
      } else {
        const pat = patternRef.current;
        const sng = songRef.current;
        const i = stepIdxRef.current % pat.length;
        const c = chordIdxRef.current % sng.length;
        const step = pat[i];
        clickAt(t, i === 0);
        chordAt(t, sng[c], step.direction === 'GIÙ');
        queueRef.current.push({ time: t, step: i, chord: c });
        nextTimeRef.current += step.duration * spb();
        stepIdxRef.current = i + 1;
        if (stepIdxRef.current >= pat.length) {
          stepIdxRef.current = 0;
          chordIdxRef.current = (c + 1) % sng.length;
        }
      }
    }
  }, [clickAt, chordAt]);

  const drawLoop = useCallback(() => {
    if (!playingRef.current) return;
    const now = ctxRef.current.currentTime;
    let ev = null;
    while (queueRef.current.length && queueRef.current[0].time <= now) ev = queueRef.current.shift();
    if (ev) {
      if (ev.count !== undefined) {
        setCountNum(ev.count);
      } else {
        setCountNum(0);
        setActiveStep(ev.step);
        setDisplayChord(ev.chord);
      }
    }
    rafRef.current = requestAnimationFrame(drawLoop);
  }, []);

  const requestWakeLock = useCallback(() => {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen')
      .then((l) => { wakeLockRef.current = l; })
      .catch(() => {});
  }, []);
  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) { wakeLockRef.current.release().catch(() => {}); wakeLockRef.current = null; }
  }, []);

  const start = useCallback(() => {
    const ctx = ensureAudio();
    playingRef.current = true;
    countRef.current = 4;
    stepIdxRef.current = 0;
    queueRef.current = [];
    nextTimeRef.current = ctx.currentTime + 0.1;
    schedule();
    schedTimerRef.current = setInterval(schedule, 25);
    rafRef.current = requestAnimationFrame(drawLoop);
    requestWakeLock();
    setIsPlaying(true);
  }, [ensureAudio, schedule, drawLoop, requestWakeLock]);

  const stop = useCallback(() => {
    playingRef.current = false;
    if (schedTimerRef.current) { clearInterval(schedTimerRef.current); schedTimerRef.current = null; }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    queueRef.current = [];
    releaseWakeLock();
    setCountNum(0);
    setActiveStep(-1);
    setIsPlaying(false);
  }, [releaseWakeLock]);

  const reset = useCallback(() => {
    stop();
    stepIdxRef.current = 0;
    chordIdxRef.current = 0;
    setDisplayChord(0);
  }, [stop]);

  const togglePlay = useCallback(() => {
    if (playingRef.current) stop(); else start();
  }, [start, stop]);

  // Cleanup allo smontaggio
  useEffect(() => () => {
    playingRef.current = false;
    if (schedTimerRef.current) clearInterval(schedTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    releaseWakeLock();
  }, [releaseWakeLock]);

  // Riacquisisci il wake lock quando la scheda torna visibile
  useEffect(() => {
    const onVis = () => {
      if (playingRef.current && document.visibilityState === 'visible') requestWakeLock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [requestWakeLock]);

  // Barra spaziatrice = play/pausa (da PC)
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space') return;
      const t = e.target.tagName;
      if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA' || t === 'BUTTON') return;
      e.preventDefault();
      togglePlay();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [togglePlay]);

  /* ---------------- Handler UI ---------------- */
  const adjustBpm = (d) => setBpm((v) => Math.max(40, Math.min(200, v + d)));

  const changeChords = (value) => {
    setChords(value);
    chordIdxRef.current = 0;
    setDisplayChord(0);
  };

  const addStep = () => setPattern((p) => [...p, { direction: 'GIÙ', duration: 0.5, beat: '&' }]);
  const removeStep = (i) => setPattern((p) => (p.length > 1 ? p.filter((_, j) => j !== i) : p));
  const updateStep = (i, field, value) => setPattern((p) => p.map((s, j) => (j === i ? { ...s, [field]: value } : s)));

  const displayCur = ((displayChord % song.length) + song.length) % song.length;
  const displayNext = (displayCur + 1) % song.length;

  /* ---------------- Render ---------------- */
  return (
    <div className="app">
      <header className="header">
        <div className="title-row">
          <h1>🎸 {title || 'FollowMyRhythm'}</h1>
          <button className="btn-icon" aria-label="Impostazioni" title="Impostazioni"
                  onClick={() => setShowSettings((s) => !s)}>
            <Settings size={22} />
          </button>
        </div>
        <p className="subtitle">Metronomo visivo per ritmica di chitarra</p>
      </header>

      {showSettings && (
        <section className="card settings">
          <div className="settings-head">
            <h2>⚙️ Impostazioni</h2>
            <button className="btn-icon" aria-label="Chiudi impostazioni" onClick={() => setShowSettings(false)}>
              <X size={22} />
            </button>
          </div>

          <div className="field">
            <label htmlFor="titleInput">Titolo canzone</label>
            <input id="titleInput" type="text" value={title} autoComplete="off"
                   placeholder="Es: Alzo gli occhi verso i monti"
                   onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="chordsInput">Progressione accordi (separati da spazio)</label>
            <input id="chordsInput" type="text" value={chords} autoComplete="off" autoCapitalize="characters"
                   placeholder="Es: SOL SIm DO RE SOL"
                   onChange={(e) => changeChords(e.target.value)} />
            <p className="hint">Accordi disponibili: {Object.keys(CHORDS).join(', ')}</p>
          </div>

          <div className="field">
            <div className="pat-head">
              <label style={{ margin: 0 }}>Pattern ritmo personalizzato</label>
              <button className="btn btn-add" onClick={addStep}><Plus size={16} /> Aggiungi</button>
            </div>
            <div className="pat-rows">
              {pattern.map((step, i) => (
                <div className="pat-row" key={i}>
                  <span className="idx">{i + 1}.</span>
                  <select aria-label={`Direzione pennata ${i + 1}`} value={step.direction}
                          onChange={(e) => updateStep(i, 'direction', e.target.value)}>
                    <option value="GIÙ">↓ GIÙ</option>
                    <option value="SU">↑ SU</option>
                  </select>
                  <select aria-label={`Durata pennata ${i + 1}`} value={String(step.duration)}
                          onChange={(e) => updateStep(i, 'duration', parseFloat(e.target.value))}>
                    <option value="2">2/4</option>
                    <option value="1">1/4</option>
                    <option value="0.5">1/8</option>
                    <option value="0.25">1/16</option>
                  </select>
                  <input type="text" maxLength={2} value={step.beat}
                         aria-label={`Etichetta pennata ${i + 1}`}
                         onChange={(e) => updateStep(i, 'beat', e.target.value)} />
                  {pattern.length > 1 && (
                    <button className="btn-del" aria-label={`Elimina pennata ${i + 1}`}
                            onClick={() => removeStep(i)}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="hint">
              Configura direzione (↓/↑), durata ed etichetta per ogni pennata.
              Le modifiche si salvano da sole su questo dispositivo.
            </p>
          </div>
        </section>
      )}

      <section className="chords-now">
        <div className="chord-main">
          <div className="label">Accordo corrente</div>
          <div className="value">{song[displayCur]}</div>
        </div>
        <div className="chord-arrow">→</div>
        <div className="chord-next">
          <div className="label">Prossimo</div>
          <div className="value">{song[displayNext]}</div>
        </div>
      </section>

      <section className="pattern-scroll">
        <div className="pattern-row">
          {pattern.map((step, i) => {
            const isFirst = i === 0;
            const cls = ['step'];
            if (isFirst) cls.push('first');
            if (isPlaying && i === activeStep) cls.push('on');
            else if (isPlaying && activeStep >= 0 && i < activeStep) cls.push('past');
            return (
              <div className={cls.join(' ')} key={i}>
                <span className="tag tag-beat">{step.beat}</span>
                {isFirst && <span className="tag tag-one">1</span>}
                <div className="arrow">{step.direction === 'GIÙ' ? '↓' : '↑'}</div>
                <div className="dir">{step.direction === 'GIÙ' ? 'GIÙ' : 'SU'}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="label">Progressione</div>
        <div className="prog-row">
          {song.map((name, i) => {
            const cls = ['chip'];
            if (!resolveChord(name)) cls.push('unknown');
            if (i === displayCur) cls.push('now');
            else if (i === displayNext && displayNext !== displayCur) cls.push('next');
            return <div className={cls.join(' ')} key={i}>{name}</div>;
          })}
        </div>
      </section>

      <section className="card">
        <div className="label">Velocità (BPM)</div>
        <div className="bpm-controls">
          <button className="btn" onClick={() => adjustBpm(-5)}>−5</button>
          <div className="bpm-value">{bpm}</div>
          <button className="btn" onClick={() => adjustBpm(5)}>+5</button>
        </div>
        <input className="bpm-slider" type="range" min="40" max="200" step="1" value={bpm}
               aria-label="BPM" onChange={(e) => setBpm(parseInt(e.target.value, 10))} />
      </section>

      <section className="actions">
        <button className={`btn btn-play${isPlaying ? ' playing' : ''}`} onClick={togglePlay}>
          {isPlaying ? <Pause size={22} /> : <Play size={22} />}
          {isPlaying ? 'PAUSA' : 'PLAY'}
        </button>
        <button className="btn" onClick={reset}>
          <RotateCcw size={22} /> RESET
        </button>
        <button className={`btn btn-toggle ${click ? 'on-click' : 'off'}`} aria-pressed={click}
                title="Metronomo" onClick={() => setClick((v) => !v)}>
          {click ? <Volume2 size={20} /> : <VolumeX size={20} />} CLICK
        </button>
        <button className={`btn btn-toggle ${chordSound ? 'on-chord' : 'off'}`} aria-pressed={chordSound}
                title="Suono accordi" onClick={() => setChordSound((v) => !v)}>
          🎸 ACCORDI
        </button>
      </section>

      <section className="card">
        <div className="label">Legenda</div>
        <div className="legend-grid">
          <div><span className="dot dot-active" /><span>Pennata attiva</span></div>
          <div><span className="dot dot-first" /><span>Primo battere (accento)</span></div>
          <div><span className="dot dot-past" /><span>Pennata passata</span></div>
          <div><span aria-hidden="true">⚙️</span><span>Personalizza ritmo e accordi</span></div>
        </div>
        <p className="hint" style={{ textAlign: 'center', marginTop: '.75rem' }}>
          Scorciatoia PC: <strong>barra spaziatrice</strong> = play/pausa
        </p>
      </section>

      {countNum > 0 && (
        <div className="count-overlay">
          <div className="count-box">
            <div className="label">Prepàrati</div>
            <div className="num">{countNum}</div>
          </div>
        </div>
      )}
    </div>
  );
}
