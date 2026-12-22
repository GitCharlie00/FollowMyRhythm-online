import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource-variable/figtree';
import './index.css';

// @ts-expect-error App.jsx non ha tipi
import App from './App.jsx';
// @ts-expect-error file JavaScript senza tipi
import { setLang } from './i18n/index.js';

// In sviluppo la lingua si sceglie dall'indirizzo (/en/); nel sito pubblicato è scritta nella pagina.
setLang(import.meta.env.DEV ? location.pathname.split('/')[1] : document.documentElement.lang);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
