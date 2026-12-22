import { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { importSong } from './import.js';
import { cleanSong } from './song.js';

const EXAMPLE = `La mia canzone

Strofa
SOL            DO
Qui ci sono le parole
SOL          RE7
e gli accordi stanno sopra

Ritornello
DO   SOL   RE7   SOL`;

async function readText(file) {
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export default function ImportDialog({ steps, onClose, onImport }) {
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
    if (file.size > 200_000) { setError('Il file è troppo grande. Serve un file di solo testo, non un PDF o un audio.'); return; }
    const content = await readText(file);
    if (content.includes('\0') || content.startsWith('%PDF')) { setError('Questo file non è di solo testo. Apri il documento, copia tutto e incollalo qui.'); return; }
    setError('');
    setFileName(file.name.replace(/\.[^.]+$/, ''));
    setText(content);
  };
  const confirm = () => onImport(cleanSong({
    title: found.title || 'La mia canzone', bpm: 80, parts: found.parts.map((p) => ({ ...p, steps })),
  }));

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="importTitle">
      <header>
        <h2 id="importTitle">Carica la tua canzone</h2>
        <button aria-label="Chiudi" onClick={() => ref.current.close()}><X /></button>
      </header>
      <p>Copia una canzone con gli accordi da un sito o da un documento e incollala qui. Deve essere scritta così:</p>
      <div className="example">
        <pre>{EXAMPLE.split('\n').map((l, i) => <span key={i} className={/^(Strofa|Ritornello)$/.test(l) ? 'name' : /^(SOL|DO)\b/.test(l) ? 'line' : ''}>{l || ' '}{'\n'}</span>)}</pre>
        <ul>
          <li><b className="line">Accordi</b> su una riga da soli, sopra le parole</li>
          <li><b className="name">Nome della parte</b> su una riga da solo, se vuoi dividerla</li>
          <li>Vanno bene SOL SIm RE7 oppure G Bm D7</li>
          <li>Le parole sono facoltative: bastano gli accordi</li>
        </ul>
      </div>
      <div className="formhead">
        <label htmlFor="sheet">La tua canzone</label>
        <button className="link" onClick={() => { setText(EXAMPLE); setError(''); }}>Prova con l’esempio</button>
      </div>
      <textarea id="sheet" rows={7} value={text} placeholder="Incolla qui" spellCheck="false" autoCapitalize="off" onChange={(e) => { setText(e.target.value); setError(''); }} />
      <label className="file"><Upload aria-hidden="true" />Oppure apri un file .txt o ChordPro
        <input id="sheetFile" type="file" accept=".txt,.cho,.chopro,.chordpro,.crd,.pro,text/plain" onChange={pickFile} />
      </label>
      <div role="status">
        {error && <p className="error">{error}</p>}
        {found && !total && <p className="error">Non trovo accordi. Scrivili su una riga a parte sopra le parole, oppure così: [SOL]parola.</p>}
        {total > 0 && (
          <>
            <p><b>{total === 1 ? '1 accordo' : `${total} accordi`} in {found.parts.length === 1 ? '1 parte' : `${found.parts.length} parti`}</b></p>
            <ul>{found.parts.map((p, i) => <li key={i}><b>{p.name}</b> {p.chords}</li>)}</ul>
            {found.simplified.length > 0 && <p>Semplificati: {found.simplified.join(', ')}.</p>}
            {found.unknown.length > 0 && <p className="error">Non so suonare {found.unknown.join(', ')}: potrai sostituirli dopo.</p>}
            {found.cut && <p className="error">La canzone è molto lunga: ne carico solo una parte.</p>}
          </>
        )}
      </div>
      <button className="save" disabled={!total} onClick={confirm}>Carica la canzone</button>
      <p className="note">Tutto resta sul tuo dispositivo. Conserviamo gli accordi, non le parole. PDF, foto e audio non si possono leggere: dal PDF copia il testo e incollalo.</p>
    </dialog>
  );
}
