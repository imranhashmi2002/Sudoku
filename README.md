# Sudoku

An offline Sudoku game for Android that also teaches you how to solve.

- **Play:** Easy, Medium, Hard and Expert puzzles. Each one is checked to have exactly one solution and graded by the techniques it needs, with no guessing required. You get notes, unlimited **Fast Pencil** (fills every candidate), undo, erase, a mistake check, timer and pause, statistics, and light and dark themes.
- **Smart hints:** every hint names the technique, highlights the cells and explains what to do and why.
- **Auto complete:** a button beside the board appears once 60% of the empty cells are solved and fills in the rest.
- **Smart notes:** a note for a digit that its row, column or box already has is refused, and that digit glows red three times.
- **Visual walkthroughs:** every hint and lesson explains the step in stages (Back / Next). Each stage lights up only what it talks about and draws on the board: green lines for strong links, blue dashes for "can't both be", orange arrows for "forces", red dots for "sees", and labels such as BASE, ROOF, KNOT, END, PIVOT, WING, TWIN, BRIDGE.
- **Role names:** Skyscraper base and roofs, Kite knot and far ends, fish base and cover lines, wing pivot and wings, W-Wing twins and bridge, colouring green and blue, rectangle corners. Each is a button that makes its cells glow.
- **Tap to find:** in hints and lessons, cell and unit names (R6C6, row 3, columns 2 and 9, box 5) are tappable and make those cells glow on the board.
- **Why ignore the other digits:** when the pattern cells have other notes, the hint explains why those digits can be ignored (or why they are removed).
- **Keep screen on:** the sun button next to the timer (also in the game menu and Settings) stops the screen turning off.
- **Learn:** 26 lessons, from the basic rules to X-Wing, Swordfish, XY-Wing, W-Wing, Simple Colouring, Unique Rectangle, BUG+1 and XY-Chain. Each technique is explained in simple words with a one-line memory trick, has a "Learn in depth" walkthrough (what, why, step by step, where to look, common mistakes) and 12 real example grids. You fill the candidates, find the pattern, see why it works, and then keep solving. A "Memory tricks" sheet lists every trick for quick revision.

No internet permission, no ads, no data collected.

## Install

1. On your phone, open **Releases → Latest** on this page and download the `.apk` file.
2. Open it. If Android asks, allow installing apps from this source.
3. New versions install over the old one, and your stats and saved game are kept.

## Project

- `www/`: the app (HTML, CSS, JavaScript). `js/engine.js` holds the solver, generator and all techniques.
- `tools/build-data.js`: builds the graded puzzle bank and the lesson grids (`www/js/data.js`). `--lessons-only` keeps the bank and rebuilds only the lesson grids.
- `www/js/walk.js`: the step-by-step walkthrough (stages, role names, lines, labels) for every technique.
- `tests/walk.test.js`: builds a walkthrough for every step of many generated puzzles.
- `www/js/lessons-easy.js`: simple explanations, memory tricks and in-depth notes for every technique.
- `tests/engine.test.js`: checks that every technique only removes wrong candidates and places right digits.
- `android/`: a small Android app that shows `www/`, fully offline.
- Every push to `main` builds a signed `.apk` with GitHub Actions and publishes it as a release.
