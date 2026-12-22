// Motore audio: tutto è programmato sull'orologio dell'AudioContext, non sui timer del browser.
import { getChord } from './chords.js';
import { totalUnits } from './song.js';

export function createEngine(getState, onEvent) {
  let ctx, master, run, timer, raf;
  let playing = false;
  let next = 0, step = 0, chord = 0, count = 0, bpm = 80;
  let queue = [];
  let ringing = [];
  const strings = new Map();

  function open() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createDynamicsCompressor();
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume();
  }

  // Corda pizzicata (Karplus-Strong): rumore che gira in una linea di ritardo e si smorza.
  function pluck(midi) {
    if (strings.has(midi)) return strings.get(midi);
    const sr = ctx.sampleRate;
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const n = Math.round(sr / freq - 0.5);
    const buffer = ctx.createBuffer(1, Math.floor(sr * 2.4), sr);
    const d = buffer.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < n; i++) { prev = 0.5 * prev + 0.5 * (Math.random() * 2 - 1); d[i] = prev; }
    const damp = midi < 52 ? 0.996 : 0.993;
    for (let i = n; i < d.length; i++) d[i] = damp * 0.5 * (d[i - n] + (i > n ? d[i - n - 1] : 0));
    const fade = Math.floor(sr * 0.2);
    for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
    const string = { buffer, rate: freq / (sr / (n + 0.5)) };
    strings.set(midi, string);
    return string;
  }

  function strum(time, name, dir, out = run) {
    for (const g of ringing) g.gain.setTargetAtTime(0, time, 0.025);
    ringing = [];
    const notes = getChord(name)?.midi.filter((m) => m !== null);
    if (!notes) return;
    // In su la mano prende soprattutto le corde acute.
    const order = dir === 'U' ? notes.slice(-4).reverse() : notes;
    order.forEach((midi, i) => {
      const t = time + i * (dir === 'X' ? 0.004 : 0.013);
      const { buffer, rate } = pluck(midi);
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      gain.gain.setValueAtTime(dir === 'U' ? 0.38 : 0.5, t);
      if (dir === 'X') gain.gain.setTargetAtTime(0, t + 0.01, 0.018);
      else ringing.push(gain);
      src.connect(gain).connect(out);
      src.start(t);
    });
  }

  function click(time, accent) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = accent ? 1500 : 1000;
    gain.gain.setValueAtTime(accent ? 0.35 : 0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    osc.connect(gain).connect(run);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  function schedule() {
    // In secondo piano i timer rallentano: si programma con più anticipo.
    const horizon = ctx.currentTime + (document.hidden ? 1.6 : 0.12);
    while (next < horizon) {
      const { bars, from, to, clickOn, guitarOn, ramp } = getState();
      if (chord < from || chord >= to) { chord = from; step = 0; }
      const beat = 60 / bpm;
      if (count > 0) {
        click(next, count === countBeats(bars[chord].steps));
        queue.push({ time: next, count });
        count--;
        next += beat;
        continue;
      }
      if (step >= bars[chord].steps.length) {
        step = 0;
        chord++;
        if (chord >= to) {
          chord = from;
          if (ramp && bpm < ramp) bpm = Math.min(ramp, bpm + 5);
        }
      }
      const { steps } = bars[chord];
      const unit = 60 / bpm / 4;
      const s = steps[step];
      let pos = 0;
      for (let i = 0; i < step; i++) pos += steps[i].len;
      if (clickOn) for (let u = 0; u < s.len; u++) if ((pos + u) % 4 === 0) click(next + u * unit, pos + u === 0);
      if (guitarOn && s.dir !== 'R') strum(next, bars[chord].chord, s.dir);
      queue.push({ time: next, step, chord, bpm });
      next += s.len * unit;
      step++;
    }
  }

  function draw() {
    if (!playing) return;
    // outputLatency: con cuffie Bluetooth l'immagine aspetta il suono.
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    let event;
    while (queue.length && queue[0].time <= now) event = queue.shift();
    if (event) onEvent(event);
    raf = requestAnimationFrame(draw);
  }

  function start() {
    if (playing) return;
    open();
    playing = true;
    run = ctx.createGain();
    run.connect(master);
    const state = getState();
    bpm = state.bpm;
    if (chord < state.from || chord >= state.to) chord = state.from;
    count = countBeats(state.bars[chord].steps);
    step = 0;
    queue = [];
    ringing = [];
    // Prepara prima le corde, così il primo accordo non arriva in ritardo.
    for (const c of new Set(state.bars.map((b) => b.chord))) getChord(c)?.midi.forEach((m) => m !== null && pluck(m));
    next = ctx.currentTime + 0.12;
    schedule();
    timer = setInterval(schedule, 25);
    raf = requestAnimationFrame(draw);
  }

  function stop() {
    if (!playing) return;
    playing = false;
    clearInterval(timer);
    cancelAnimationFrame(raf);
    run.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    const old = run;
    setTimeout(() => old.disconnect(), 200);
  }

  return {
    start, stop,
    preview: (name) => { open(); strum(ctx.currentTime + 0.03, name, 'D', master); },
    setBpm: (n) => { bpm = n; },
    goTo: (n) => { chord = n; step = 0; },
  };
}

export const countBeats = (steps) => (totalUnits(steps) % 12 === 0 ? 3 : 4);
