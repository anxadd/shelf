# Carrel

A PDF library and study reader that runs in the browser. Books stand on a 3D shelf, open into real paper you can turn, and take ink, highlighter, tape and notes. There is a normal mode with no 3D.

PDFs, notes and marks stay in the browser on your own device. Nothing is uploaded.

## Run it

No build step. Serve the folder with any web server:

    python3 -m http.server 8000

Then open http://localhost:8000.

## What is where

- `js/shelf.js` the 3D shelf, `js/book3.js` the open book
- `js/reader.js`, `js/ink.js`, `js/scroll.js` reading and marking
- `js/bench.js`, `js/work.js`, `js/pdfwork.js` the PDF tools
- `js/scan.js` reads the words off scanned pages, English and Bangla
- `js/typeset.js` sets text and Markdown as books, `js/loupe.js` is the reading glass
- `js/store.js` saving, in IndexedDB
- `sw.js` keeps the app on the device for offline use

## Made with

three.js (MIT), pdf.js (Apache 2.0), pdf-lib (MIT), perfect-freehand (MIT), Tesseract via tesseract.js (Apache 2.0), HarfBuzz (MIT), hyphen (ISC). Fonts: Barlow and Libre Caslon Condensed; for typeset books IM Fell, EB Garamond, Literata, UnifrakturMaguntia, Noto Serif Bengali, Noto Sans Math and IBM Plex Mono (all SIL OFL); Liberation and Foxit fonts from pdf.js. Sounds: SFX Kit by Wyzowl (CC0), see `sound/LICENSE.txt`.

## Changing it

Run `sh stamp.sh` before pushing. It names the offline copy after the files' contents, so devices notice there is a new version.

`node test/run.mjs` drives the app in a real browser and checks the parts that must never lose work: page edits, scans, backups and offline updates. It needs `playwright`, and `CHROME=/path/to/chrome` if you want your own browser. GitHub runs it on every push.
