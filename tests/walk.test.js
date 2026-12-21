// Every hint step gets a clean walkthrough: frames, valid cells, no "undefined" in the text.
// Usage: node tests/walk.test.js [puzzles]
const SE = require('../www/js/engine.js'), SW = require('../www/js/walk.js');
const N = +process.argv[2] || 150, rand = SE.rng(7);
let steps = 0, bad = 0; const seen = {};
const ok = x => Number.isInteger(x) && x >= 0 && x < 81;
for (let k = 0; k < N; k++) {
  const { puzzle } = SE.makePuzzle(rand);
  const g = puzzle.slice(), c = SE.basicCands(g);
  for (let s = 0; s < 200; s++) {
    const st = SE.nextStep(g, c); if (!st) break;
    steps++; seen[st.id] = (seen[st.id] || 0) + 1;
    try {
      const w = SW(st, g, c);
      if (!w.frames.length) throw 'no frames';
      for (const f of w.frames) {
        if (/undefined|NaN|null/.test(f.say)) throw 'text: ' + f.say;
        for (const l of f.lines) if (!ok(l.a) || !ok(l.b)) throw 'line ' + JSON.stringify(l);
        for (const [i] of f.labels) if (!ok(i)) throw 'label';
      }
      for (const [n, cs] of w.roles) if (cs.some(x => !ok(x))) throw 'role ' + n;
    } catch (e) { if (++bad < 6) console.log(st.id, String(e).slice(0, 200)); }
    SE.apply(g, c, st);
  }
}
console.log('techniques:', Object.entries(seen).map(([k, v]) => k + ':' + v).join(' '));
console.log(bad ? `FAILED ${bad} of ${steps} steps` : `ALL PASSED ${steps} steps`);
process.exit(bad ? 1 : 0);
