// Builds www/js/data.js: graded puzzle bank + example grids for each technique lesson.
// Usage: node tools/build-data.js [minutes] [--lessons-only]  (--lessons-only keeps the current puzzle bank)
const fs = require('fs');
const path = require('path');
const SE = require('../www/js/engine.js');

const MINUTES = +process.argv[2] || 8;
const PER_LEVEL = 150, PER_LESSON = 12;
const LESSONS_ONLY = process.argv.includes('--lessons-only');
const LEVELS = ['easy', 'medium', 'hard', 'expert'];
const TARGET_CLUES = { easy: 38, medium: 31, hard: 27 };
const rand = SE.rng(20261211);
const bank = { easy: [], medium: [], hard: [], expert: [] };
if (LESSONS_ONLY) {               // reuse the current puzzle bank; only rebuild lesson grids
  const old = {};
  new Function('self', fs.readFileSync(path.join(__dirname, '../www/js/data.js'), 'utf8'))(old);
  Object.assign(bank, old.SD.bank);
}
const best = {}, extra = {};          // lessons: best = technique is the first non-single step; extra = fallback
SE.TECHS.forEach(t => { best[t.id] = []; extra[t.id] = []; });
const seenPos = new Set();
let fromThis = new Set();          // techniques already taken from the current puzzle (one each, so examples differ)
const enc = c => Array.from(c, v => v.toString(36).padStart(2, '0')).join('');

function clues(g) { return g.filter(v => v).length; }

// add givens back (symmetric pairs) up to the target while keeping the level
function fillTo(p, sol, target, level) {
  const g = p.slice();
  const empty = SE.shuffle([...Array(41).keys()].filter(i => !g[i]), rand);
  for (const i of empty) {
    if (clues(g) >= target) break;
    const j = 80 - i;
    const keep = [g[i], g[j]];
    g[i] = sol[i]; g[j] = sol[j];
    if (SE.grade(g).level !== level) { g[i] = keep[0]; g[j] = keep[1]; }
  }
  return g;
}

function addLesson(id, g, c, isBest) {
  const key = id + SE.toStr(g);
  if (seenPos.has(key) || fromThis.has(id)) return;
  const list = isBest ? best[id] : extra[id];
  if (list.length >= PER_LESSON) return;
  seenPos.add(key); fromThis.add(id);
  const basic = SE.basicCands(g);
  const same = basic.every((v, i) => v === c[i]);
  list.push(same ? { p: SE.toStr(g) } : { p: SE.toStr(g), c: enc(c) });
}

function collectLessons(p) {
  fromThis = new Set();
  const g = p.slice(), c = SE.basicCands(g);
  const T = SE.TECH;
  // hidden single at the very start
  if (T.hiddenSingle.find(g, c)) addLesson('hiddenSingle', g, c, true);
  // full house: walk singles one at a time
  {
    const g2 = p.slice(), c2 = SE.basicCands(g2);
    for (let k = 0; k < 81; k++) {
      if (T.fullHouse.find(g2, c2)) { addLesson('fullHouse', g2, c2, k > 4); break; }
      const s = T.hiddenSingle.find(g2, c2) || T.nakedSingle.find(g2, c2);
      if (!s) break;
      SE.apply(g2, c2, s);
    }
  }
  // naked single: only after no full house / hidden single remains
  {
    const g2 = p.slice(), c2 = SE.basicCands(g2);
    for (;;) {
      const s = T.fullHouse.find(g2, c2) || T.hiddenSingle.find(g2, c2);
      if (!s) break;
      SE.apply(g2, c2, s);
    }
    if (g2.some(v => !v) && T.nakedSingle.find(g2, c2)) addLesson('nakedSingle', g2, c2, true);
  }
  // everything else: after all singles, with plain candidates
  for (;;) {
    const s = T.fullHouse.find(g, c) || T.hiddenSingle.find(g, c) || T.nakedSingle.find(g, c);
    if (!s) break;
    SE.apply(g, c, s);
  }
  if (g.every(v => v)) return;
  let first = true;
  for (const t of SE.TECHS) {
    if (SE.SINGLES.includes(t.id)) continue;
    if (t.find(g, c)) { addLesson(t.id, g, c, first); first = false; }
  }
  // fallback for rare ones: walk the full logical solve, with the candidates at that point
  const need = SE.TECHS.filter(t => best[t.id].length + extra[t.id].length < PER_LESSON && !SE.SINGLES.includes(t.id));
  if (!need.length) return;
  for (let k = 0; k < 200; k++) {
    for (const t of need) if (t.find(g, c)) addLesson(t.id, g, c, false);
    const s = SE.nextStep(g, c);
    if (!s) break;
    SE.apply(g, c, s);
  }
}

const start = Date.now();
let made = 0;
const full = () => LEVELS.every(l => bank[l].length >= PER_LEVEL) &&
  SE.TECHS.every(t => best[t.id].length + extra[t.id].length >= PER_LESSON);

while (!full() && Date.now() - start < MINUTES * 60000) {
  const { puzzle, solution } = SE.makePuzzle(rand);
  made++;
  if (LESSONS_ONLY && made % 2000 === 0) console.log(`${made} made in ${((Date.now() - start) / 1000) | 0}s — ` + SE.TECHS.map(t => t.id + " " + (best[t.id].length + extra[t.id].length)).filter(x => !x.endsWith(" " + PER_LESSON)).join(", "));
  const gr = SE.grade(puzzle);
  collectLessons(puzzle);
  if (!gr.solved) continue;
  const lv = LEVELS[gr.level];
  if (bank[lv].length >= PER_LEVEL) continue;
  const p = TARGET_CLUES[lv] ? fillTo(puzzle, solution, TARGET_CLUES[lv], gr.level) : puzzle;
  bank[lv].push(SE.toStr(p));
  if (made % 200 === 0) {
    console.log(`${made} made in ${((Date.now() - start) / 1000) | 0}s — ` +
      LEVELS.map(l => l + ' ' + bank[l].length).join(', '));
  }
}

const lessons = {};
for (const t of SE.TECHS) lessons[t.id] = best[t.id].concat(extra[t.id]).slice(0, PER_LESSON);

console.log(`\nmade ${made} puzzles in ${((Date.now() - start) / 1000) | 0}s`);
console.log('bank:', LEVELS.map(l => l + ' ' + bank[l].length).join(', '));
console.log('lessons:', SE.TECHS.map(t => `${t.id} ${best[t.id].length}+${extra[t.id].length}`).join(', '));

const out = '/* Built by tools/build-data.js. Puzzle bank (graded by the techniques they need) and lesson grids. */\n' +
  'self.SD = ' + JSON.stringify({ bank, lessons }) + ';\n';
fs.writeFileSync(path.join(__dirname, '../www/js/data.js'), out);
console.log('wrote www/js/data.js,', out.length, 'bytes');
