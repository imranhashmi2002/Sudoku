# Sudoku

An offline Sudoku game for Android that also teaches you how to solve.

- **Play:** Easy, Medium, Hard and Expert puzzles. Each one is checked to have exactly one solution and graded by the techniques it needs, with no guessing required. You get notes, unlimited **Fast Pencil** (fills every candidate), undo, erase, a mistake check, timer and pause, statistics, and light and dark themes.
- **Smart hints:** every hint names the technique, highlights the cells and explains what to do and why.
- **Learn:** 26 lessons, from the basic rules to X-Wing, Swordfish, XY-Wing, W-Wing, Simple Colouring, Unique Rectangle, BUG+1 and XY-Chain. Each lesson opens real example grids. You fill the candidates, find the pattern, see why it works, and then keep solving.

No internet permission, no ads, no data collected.

## Install

1. On your phone, open **Releases → Latest** on this page and download the `.apk` file.
2. Open it. If Android asks, allow installing apps from this source.
3. New versions install over the old one, and your stats and saved game are kept.

## Project

- `www/`: the app (HTML, CSS, JavaScript). `js/engine.js` holds the solver, generator and all techniques.
- `tools/build-data.js`: builds the graded puzzle bank and the lesson grids (`www/js/data.js`).
- `tests/engine.test.js`: checks that every technique only removes wrong candidates and places right digits.
- `android/`: a small Android app that shows `www/`, fully offline.
- Every push to `main` builds a signed `.apk` with GitHub Actions and publishes it as a release.
