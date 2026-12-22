# FollowMyRhythm, versione online

Allena la ritmica della chitarra: ritmi di pennata, accordi con diagramma e metronomo, da telefono o computer.
In italiano, inglese, spagnolo, francese, tedesco e portoghese.

## Comandi

    npm install
    npm run dev      # prova in locale (altre lingue: /en/, /es/...)
    npm test         # accordi, link, importazione, testi completi in ogni lingua
    npm run build    # crea dist/ con tutte le pagine
    npm run preview  # guarda dist/, guide comprese

## Dove mettere le mani

- `src/i18n/`: tutti i testi, un file per lingua. Per aggiungerne una: nuovo file, poi `src/i18n/index.js` e `public/anteprima-xx.png` (1200x630)
- `src/song.js`: canzoni, ritmi e giri pronti, formato dei link condivisi
- `src/import.js`: lettura dei testi con accordi e dei file ChordPro
- `src/chords.js`: posizioni degli accordi (suono e diagramma derivano da qui)
- `src/config.js`: link per le offerte, indirizzo del sito, codice di Google Search Console
- `src/engine.js`: audio e tempo
- `src/App.jsx`, `src/Editor.jsx`: allenatore. `src/Guides.jsx`: guide a ritmi e accordi. `src/Site.jsx`: parti comuni
- `scripts/prerender.mjs`: pagine statiche, titoli per i motori di ricerca, `sitemap.xml`

## Pubblicazione

A ogni push su `main`, `.github/workflows/deploy.yml` pubblica su GitHub Pages
(da attivare in Settings > Pages > Source: GitHub Actions). L'indirizzo si ricava dal nome della repo;
con un dominio proprio, imposta `SITE_URL` (con la barra finale) nel passo di build.
