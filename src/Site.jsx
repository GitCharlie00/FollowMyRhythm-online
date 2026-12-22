// Pezzi comuni all'allenatore e alle guide.
import { Globe } from 'lucide-react';
import { DONATE_URL } from './config.js';
import { Stroke } from './Glyphs.jsx';
import { L, LANGS, href, lang } from './i18n/index.js';

export function MiniRhythm({ steps }) {
  return <span className="mini">{steps.map((s, i) => <span key={i} className={`len${s.len}`}><Stroke dir={s.dir} /></span>)}</span>;
}

/** Tazzina: il vapore sono tre corde, che vibrano al passaggio del mouse. */
function Cup() {
  return (
    <svg className="cup" viewBox="0 0 48 48" aria-hidden="true">
      <g className="steam"><path d="M14 4v11" /><path d="M21 2v13" /><path d="M28 4v11" /></g>
      <path className="body" d="M6 20h30v10a11 11 0 0 1-11 11h-8A11 11 0 0 1 6 30z" />
      <path className="handle" d="M36 23h2a5.5 5.5 0 0 1 0 11h-3" />
    </svg>
  );
}

const Donate = ({ className, children }) => (
  <a className={className} href={DONATE_URL} target="_blank" rel="noopener noreferrer"><Cup />{children}</a>
);

export function TopBar({ page = 'home', children }) {
  return (
    <header className="top">
      <a className="brand" href={href()}>FollowMyRhythm</a>
      <details className="langs">
        <summary aria-label={`${L.language}: ${L.name}`}><Globe aria-hidden="true" />{lang.toUpperCase()}</summary>
        <LangLinks page={page} />
      </details>
      {children}
      {DONATE_URL && <Donate className="coffee"><span>{L.donate.button}</span></Donate>}
    </header>
  );
}

function LangLinks({ page }) {
  return (
    <ul>
      {Object.entries(LANGS).map(([code, l]) => (
        <li key={code}><a href={href(page, code)} lang={code} hrefLang={code} aria-current={code === lang ? 'page' : undefined}>{l.name}</a></li>
      ))}
    </ul>
  );
}

export function Support() {
  if (!DONATE_URL) return null;
  return (
    <section className="support">
      <div className="wrap">
        <div>
          <h2>{L.donate.title}</h2>
          <p>{L.donate.text}</p>
        </div>
        <div>
          <Donate className="bigcoffee">{L.donate.button}</Donate>
          <small>{L.donate.note}</small>
        </div>
      </div>
    </section>
  );
}

export function Footer({ page = 'home' }) {
  return (
    <footer>
      <div className="wrap">
        <p>{L.footer}</p>
        <nav>
          <a href={href()}>{L.guide.home}</a>
          <a href={href('rhythmsPage')}>{L.rhythmsPage.link}</a>
          <a href={href('chordsPage')}>{L.chordsPage.link}</a>
        </nav>
        <nav aria-label={L.language}><LangLinks page={page} /></nav>
      </div>
    </footer>
  );
}
