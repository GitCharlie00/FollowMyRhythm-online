import { getChord } from './chords.js';

export function Stroke({ dir }) {
  const path = {
    D: 'M12 3v17M5 13l7 7 7-7',
    U: 'M12 21V4M5 11l7-7 7 7',
    X: 'M6 6l12 12M18 6L6 18',
    R: 'M9 12h6',
  }[dir];
  return <svg className="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>;
}

export function Diagram({ name }) {
  const chord = getChord(name);
  if (!chord) return null;
  const pressed = chord.frets.filter((f) => f > 0);
  const base = Math.max(...pressed) <= 4 ? 1 : Math.min(...pressed);
  const X = (i) => 16 + i * 12;
  return (
    <svg className="diagram" viewBox="2 0 96 84" aria-hidden="true">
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
      {base > 1 && <text x="84" y="29">{base}</text>}
    </svg>
  );
}
