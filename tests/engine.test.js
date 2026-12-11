// Checks every technique against the real solution: a step must never remove the right digit
// or place a wrong one. Usage: node tests/engine.test.js [puzzles]
const SE = require('../www/js/engine.js');
const N = +process.argv[2] || 300;
const rand = SE.rng(12345);
let fails = 0, checks = 0;
const seen = {};
const ok = (cond, msg) => { checks++; if (!cond) { fails++; if (fails < 20) console.log('FAIL', msg); } };

// solver basics
const { puzzle, solution } = SE.makePuzzle(rand);
ok(SE.isUnique(puzzle), 'generated puzzle is unique');
ok(SE.solve(puzzle).solution.join('') === solution.join(''), 'solver finds the solution');

for (let n = 0; n < N; n++) {
  const { puzzle: p, solution: sol } = SE.makePuzzle(rand);
  const g = p.slice(), c = SE.basicCands(g);
  for (let guard = 0; guard < 300; guard++) {
    if (g.every(v => v)) break;
    // test every technique on this state, not only the first one
    let first = null;
    for (const t of SE.TECHS) {
      const s = t.find(g, c);
      if (!s) continue;
      seen[t.id] = (seen[t.id] || 0) + 1;
      for (const [i, d] of s.place) ok(sol[i] === d, `${t.id} placed ${d} at ${SE.cellName(i)} (should be ${sol[i]})`);
      for (const [i, d] of s.elim) ok(sol[i] !== d, `${t.id} removed ${d} from ${SE.cellName(i)} (the answer)`);
      ok(s.place.length + s.elim.length > 0, `${t.id} step does something`);
      ok(typeof s.text === 'string' && s.text.length > 20, `${t.id} has an explanation`);
      if (!first) first = s;
    }
    if (!first) break;
    SE.apply(g, c, first);
  }
  ok(g.every((v, i) => !v || v === sol[i]), 'no wrong digits placed');
}

// transforms keep the puzzle valid and unique
for (let k = 0; k < 30; k++) {
  const { puzzle: p } = SE.makePuzzle(rand);
  const t = SE.transform(SE.toStr(p), rand);
  ok(SE.isUnique(t), 'transformed puzzle is unique');
  ok(SE.grade(t).level === SE.grade(p).level, 'transform keeps difficulty');
}

console.log('techniques seen:', Object.entries(seen).map(([k, v]) => k + ':' + v).join(' '));
console.log(fails ? `FAILED ${fails} of ${checks} checks` : `ALL PASSED ${checks} checks, 0 failures`);
process.exit(fails ? 1 : 0);
