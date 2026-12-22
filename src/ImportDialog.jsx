import { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { getChord, parseChords } from './chords.js';
import { L } from './i18n/index.js';
import { importSong } from './import.js';
import { cleanSong } from './song.js';

/** Colora l'esempio con le stesse regole di lettura: nomi delle parti e righe di accordi. */
const lineKind = (line) => {
  if (line === L.imp.verse || line === L.imp.chorus) return 'name';
  return line && parseChords(line).every(getChord) ? 'line' : '';
};

async function readText(file) {
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export default function ImportDialog({ steps, onClose, onImport }) {
  const T = L.imp;
  const ref = useRef(null);
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { ref.current.showModal(); }, []);

  const found = text.trim() ? importSong(text, fileName) : null;
  const total = found?.parts.reduce((n, p) => n + p.chords.split(' ').length, 0) ?? 0;

  const pickFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 200_000) { setError(T.tooBig); return; }
    const content = await readText(file);
    if (content.includes('\0') || content.startsWith('%PDF')) { setError(T.notText); return; }
    setError('');
    setFileName(file.name.replace(/\.[^.]+$/, ''));
    setText(content);
  };
  const confirm = () => onImport(cleanSong({
    title: found.title || T.mySong, bpm: 80, parts: found.parts.map((p) => ({ ...p, steps })),
  }));

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="importTitle">
      <header>
        <h2 id="importTitle">{T.title}</h2>
        <button aria-label={T.close} onClick={() => ref.current.close()}><X /></button>
      </header>
      <p>{T.intro}</p>
      <div className="example">
        <pre>{T.example.split('\n').map((l, i) => <span key={i} className={lineKind(l)}>{l || ' '}{'\n'}</span>)}</pre>
        <ul>
          {T.rules.map(([key, text], i) => <li key={text}>{key && <b className={i ? 'name' : 'line'}>{key}</b>}{text}</li>)}
        </ul>
      </div>
      <div className="formhead">
        <label htmlFor="sheet">{T.yours}</label>
        <button className="link" onClick={() => { setText(T.example); setError(''); }}>{T.tryIt}</button>
      </div>
      <textarea id="sheet" rows={7} value={text} placeholder={T.paste} spellCheck="false" autoCapitalize="off" onChange={(e) => { setText(e.target.value); setError(''); }} />
      <label className="file"><Upload aria-hidden="true" />{T.file}
        <input id="sheetFile" type="file" accept=".txt,.cho,.chopro,.chordpro,.crd,.pro,text/plain" onChange={pickFile} />
      </label>
      <div role="status">
        {error && <p className="error">{error}</p>}
        {found && !total && <p className="error">{T.none}</p>}
        {total > 0 && (
          <>
            <p><b>{T.found(total, found.parts.length)}</b></p>
            <ul>{found.parts.map((p, i) => <li key={i}><b>{p.name}</b> {p.chords}</li>)}</ul>
            {found.simplified.length > 0 && <p>{T.simplified}: {found.simplified.join(', ')}.</p>}
            {found.unknown.length > 0 && <p className="error">{T.unknown(found.unknown.join(', '))}</p>}
            {found.cut && <p className="error">{T.cut}</p>}
          </>
        )}
      </div>
      <button className="save" disabled={!total} onClick={confirm}>{T.load}</button>
      <p className="note">{T.note}</p>
    </dialog>
  );
}
