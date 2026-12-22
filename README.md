# FollowMyRhythm, versione online

Allena la ritmica della chitarra: ritmi di pennata, accordi con diagramma e metronomo, da telefono o computer.

## Comandi

    npm install
    npm run dev      # prova in locale
    npm test         # accordi, link, ritmi pronti
    npm run build    # crea dist/

## Dove mettere le mani

- `src/song.js`: canzoni, ritmi e giri pronti, formato dei link condivisi
- `src/import.js`: lettura dei testi con accordi e dei file ChordPro
- `src/chords.js`: posizioni degli accordi (suono e diagramma derivano da qui)
- `src/config.js`: link per le offerte
- `src/engine.js`: audio e tempo
- `src/App.jsx`, `src/index.css`: interfaccia

## Pubblicazione

A ogni push su `main`, `.github/workflows/deploy.yml` pubblica su GitHub Pages
(da attivare in Settings > Pages > Source: GitHub Actions). Il nome della repo è libero.
Con un dominio proprio, imposta `SITE_URL` (con la barra finale) nel passo di build:
serve all'anteprima mostrata quando si condivide il link.
