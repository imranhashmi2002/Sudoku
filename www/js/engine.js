/* Sudoku engine: grid helpers, solver, generator, and human solving techniques.
   Works in the browser (self.SE) and in Node (module.exports). */
(function (root) {
  'use strict';

  // ---------- geometry ----------
  const ROW = [], COL = [], BOX = [], UNITS = [], PEERS = [], CU = [];
  for (let i = 0; i < 81; i++) {
    ROW[i] = (i / 9) | 0; COL[i] = i % 9;
    BOX[i] = ((ROW[i] / 3) | 0) * 3 + ((COL[i] / 3) | 0);
  }
  // units 0-8 rows, 9-17 columns, 18-26 boxes
  for (let u = 0; u < 27; u++) UNITS.push([]);
  for (let i = 0; i < 81; i++) {
    UNITS[ROW[i]].push(i); UNITS[9 + COL[i]].push(i); UNITS[18 + BOX[i]].push(i);
  }
  for (let i = 0; i < 81; i++) {
    CU[i] = [ROW[i], 9 + COL[i], 18 + BOX[i]];
    const s = new Set();
    for (const u of CU[i]) for (const j of UNITS[u]) if (j !== i) s.add(j);
    PEERS[i] = [...s];
  }
  const SEES = new Uint8Array(81 * 81);
  for (let i = 0; i < 81; i++) for (const j of PEERS[i]) SEES[i * 81 + j] = 1;
  const sees = (a, b) => SEES[a * 81 + b] === 1;

  const ALL = 0x1ff;
  const bit = d => 1 << (d - 1);
  const POP = new Uint8Array(512), DIG = [], LOWD = new Uint8Array(512);
  for (let m = 0; m < 512; m++) {
    const ds = [];
    for (let d = 1; d <= 9; d++) if (m & bit(d)) ds.push(d);
    DIG.push(ds); POP[m] = ds.length; LOWD[m] = ds[0] || 0;
  }

  const cellName = i => 'R' + (ROW[i] + 1) + 'C' + (COL[i] + 1);
  const unitName = u => u < 9 ? 'row ' + (u + 1) : u < 18 ? 'column ' + (u - 8) : 'box ' + (u - 17);
  const unitKind = u => u < 9 ? 'row' : u < 18 ? 'column' : 'box';
  const cellList = cs => {
    const n = cs.map(cellName);
    return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  };
  const digList = ds => ds.length <= 1 ? ds.join('') : ds.slice(0, -1).join(', ') + ' and ' + ds[ds.length - 1];
  const seesAll = (i, list) => list.every(j => j !== i && sees(i, j));

  function* combos(arr, k, start = 0, acc = []) {
    if (acc.length === k) { yield acc.slice(); return; }
    for (let i = start; i <= arr.length - (k - acc.length); i++) {
      acc.push(arr[i]); yield* combos(arr, k, i + 1, acc); acc.pop();
    }
  }

  // ---------- random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, rand) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // ---------- brute-force solver ----------
  /** Counts solutions up to `limit`. Returns {count, solution}. */
  function solve(grid, limit = 2, rand = null) {
    const g = Array.from(grid);
    const r = new Int32Array(9), c = new Int32Array(9), b = new Int32Array(9);
    for (let i = 0; i < 81; i++) if (g[i]) {
      const m = bit(g[i]);
      if ((r[ROW[i]] | c[COL[i]] | b[BOX[i]]) & m) return { count: 0, solution: null };
      r[ROW[i]] |= m; c[COL[i]] |= m; b[BOX[i]] |= m;
    }
    let count = 0, sol = null;
    function rec() {
      let best = -1, bestM = 0, bestN = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = ALL & ~(r[ROW[i]] | c[COL[i]] | b[BOX[i]]);
        const n = POP[m];
        if (n < bestN) { bestN = n; best = i; bestM = m; if (n <= 1) break; }
      }
      if (best < 0) { count++; if (!sol) sol = g.slice(); return count >= limit; }
      if (bestN === 0) return false;
      let ds = DIG[bestM];
      if (rand) ds = shuffle(ds.slice(), rand);
      for (const d of ds) {
        const m = bit(d);
        g[best] = d; r[ROW[best]] |= m; c[COL[best]] |= m; b[BOX[best]] |= m;
        if (rec()) return true;
        r[ROW[best]] ^= m; c[COL[best]] ^= m; b[BOX[best]] ^= m;
      }
      g[best] = 0;
      return false;
    }
    rec();
    return { count, solution: sol };
  }
  const isUnique = g => solve(g, 2).count === 1;
  const randomSolution = rand => solve(new Array(81).fill(0), 1, rand).solution;

  // ---------- candidates ----------
  function basicCands(g) {
    const c = new Uint16Array(81);
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      let used = 0;
      for (const p of PEERS[i]) if (g[p]) used |= bit(g[p]);
      c[i] = ALL & ~used;
    }
    return c;
  }

  function apply(g, c, step) {
    for (const [i, d] of step.place || []) {
      g[i] = d; c[i] = 0;
      for (const p of PEERS[i]) c[p] &= ~bit(d);
    }
    for (const [i, d] of step.elim || []) c[i] &= ~bit(d);
  }

  // A step: {id, place:[[cell,d]], elim:[[cell,d]], cells:[pattern cells], src:[helper cells],
  //          marks:[[cell,d,'a'|'b']] (highlighted candidates), units:[unit], text, short}
  const mk = (id, o) => Object.assign({ id, place: [], elim: [], cells: [], src: [], marks: [], units: [] }, o);
  const elimText = elim => elim.map(([i, d]) => d + ' from ' + cellName(i)).join(', ');
  function groupElims(elim) {
    // "remove 7 from R1C2, R4C2"
    const byD = {};
    for (const [i, d] of elim) (byD[d] = byD[d] || []).push(i);
    return Object.keys(byD).map(d => d + ' from ' + cellList(byD[d])).join('; ');
  }

  // ---------- singles ----------
  function fullHouse(g, c) {
    for (let u = 0; u < 27; u++) {
      let empty = -1, n = 0, used = 0;
      for (const i of UNITS[u]) { if (!g[i]) { empty = i; n++; } else used |= bit(g[i]); }
      if (n !== 1) continue;
      const m = ALL & ~used;
      if (POP[m] !== 1 || !(c[empty] & m)) continue;
      const d = LOWD[m];
      return mk('fullHouse', {
        place: [[empty, d]], cells: [empty], units: [u],
        short: cellName(empty) + ' = ' + d,
        text: `${cap(unitName(u))} has only one empty cell left, ${cellName(empty)}. ` +
          `The only digit from 1 to 9 still missing in this ${unitKind(u)} is ${d}, so ${cellName(empty)} must be ${d}.`
      });
    }
    return null;
  }

  function hiddenSingle(g, c) {
    const order = [];
    for (let u = 18; u < 27; u++) order.push(u);
    for (let u = 0; u < 18; u++) order.push(u);
    for (const u of order) {
      for (let d = 1; d <= 9; d++) {
        const m = bit(d);
        let placed = false, spots = [];
        for (const i of UNITS[u]) { if (g[i] === d) { placed = true; break; } if (!g[i] && (c[i] & m)) spots.push(i); }
        if (placed || spots.length !== 1) continue;
        const i = spots[0];
        // the digits that block the other empty cells of the unit (for the picture)
        const src = new Set();
        for (const j of UNITS[u]) if (!g[j] && j !== i) for (const p of PEERS[j]) if (g[p] === d && !UNITS[u].includes(p)) { src.add(p); break; }
        return mk('hiddenSingle', {
          place: [[i, d]], cells: [i], units: [u], src: [...src],
          short: cellName(i) + ' = ' + d,
          text: `Look for ${d} in ${unitName(u)}. Every ${unitKind(u)} needs one ${d}, but each other empty cell here already sees a ${d} ` +
            `(in its row, column or box) or has had ${d} ruled out. The only place left for ${d} is ${cellName(i)}, so ${cellName(i)} = ${d}.`
        });
      }
    }
    return null;
  }

  function nakedSingle(g, c) {
    for (let i = 0; i < 81; i++) {
      if (g[i] || POP[c[i]] !== 1) continue;
      const d = LOWD[c[i]];
      const seen = [];
      for (let e = 1; e <= 9; e++) if (e !== d) seen.push(e);
      return mk('nakedSingle', {
        place: [[i, d]], cells: [i], units: CU[i].slice(),
        short: cellName(i) + ' = ' + d,
        text: `${cellName(i)} has only one candidate left. Its row, column and box (plus any eliminations already made) ` +
          `rule out ${digList(seen)} — the only digit it can still be is ${d}. So ${cellName(i)} = ${d}.`
      });
    }
    return null;
  }

  // ---------- intersections ----------
  function pointing(g, c) {
    for (let b = 0; b < 9; b++) {
      const u = 18 + b;
      for (let d = 1; d <= 9; d++) {
        const m = bit(d);
        const spots = UNITS[u].filter(i => !g[i] && (c[i] & m));
        if (spots.length < 2 || UNITS[u].some(i => g[i] === d)) continue;
        for (const [line, key, kind] of [[ROW, 0, 'row'], [COL, 9, 'column']]) {
          const l = line[spots[0]];
          if (!spots.every(i => line[i] === l)) continue;
          const lu = key + l;
          const elim = UNITS[lu].filter(i => BOX[i] !== b && !g[i] && (c[i] & m)).map(i => [i, d]);
          if (!elim.length) continue;
          return mk('pointing', {
            elim, cells: spots, units: [u, lu], marks: spots.map(i => [i, d, 'a']),
            short: `${d} in box ${b + 1} points along ${unitName(lu)}`,
            text: `In box ${b + 1}, the digit ${d} can only go in ${cellList(spots)} — and all of them are in ${unitName(lu)}. ` +
              `Box ${b + 1} must contain a ${d}, so the ${d} of ${unitName(lu)} is certainly inside box ${b + 1}. ` +
              `That means no other cell of ${unitName(lu)} can be ${d}. Remove ${groupElims(elim)}.`
          });
        }
      }
    }
    return null;
  }

  function claiming(g, c) {
    for (let lu = 0; lu < 18; lu++) {
      for (let d = 1; d <= 9; d++) {
        const m = bit(d);
        const spots = UNITS[lu].filter(i => !g[i] && (c[i] & m));
        if (spots.length < 2 || UNITS[lu].some(i => g[i] === d)) continue;
        const b = BOX[spots[0]];
        if (!spots.every(i => BOX[i] === b)) continue;
        const elim = UNITS[18 + b].filter(i => !UNITS[lu].includes(i) && !g[i] && (c[i] & m)).map(i => [i, d]);
        if (!elim.length) continue;
        return mk('claiming', {
          elim, cells: spots, units: [lu, 18 + b], marks: spots.map(i => [i, d, 'a']),
          short: `${d} in ${unitName(lu)} is locked in box ${b + 1}`,
          text: `In ${unitName(lu)}, the digit ${d} can only go in ${cellList(spots)}, and all of them are inside box ${b + 1}. ` +
            `${cap(unitName(lu))} must contain a ${d}, so box ${b + 1}'s ${d} has to be one of these cells. ` +
            `No other cell in box ${b + 1} can be ${d}. Remove ${groupElims(elim)}.`
        });
      }
    }
    return null;
  }

  // ---------- subsets ----------
  const SUBSET_NAME = { 2: 'pair', 3: 'triple', 4: 'quad' };
  function nakedSubset(n, id) {
    return function (g, c) {
      for (let u = 0; u < 27; u++) {
        const cells = UNITS[u].filter(i => !g[i] && POP[c[i]] >= 2 && POP[c[i]] <= n);
        if (cells.length < n) continue;
        for (const set of combos(cells, n)) {
          let m = 0; for (const i of set) m |= c[i];
          if (POP[m] !== n) continue;
          const elim = [];
          for (const i of UNITS[u]) if (!g[i] && !set.includes(i)) for (const d of DIG[c[i] & m]) elim.push([i, d]);
          if (!elim.length) continue;
          const ds = DIG[m];
          return mk(id, {
            elim, cells: set, units: [u], marks: set.flatMap(i => DIG[c[i]].map(d => [i, d, 'a'])),
            short: `Naked ${SUBSET_NAME[n]} ${ds.join('')} in ${unitName(u)}`,
            text: `In ${unitName(u)}, the ${n} cells ${cellList(set)} contain only the candidates ${digList(ds)} between them. ` +
              `${n} cells that can hold only ${n} digits must use up exactly those digits (in some order). ` +
              `So no other cell in ${unitName(u)} can be ${ds.join(' or ')}. Remove ${groupElims(elim)}.`
          });
        }
      }
      return null;
    };
  }

  function hiddenSubset(n, id) {
    return function (g, c) {
      for (let u = 0; u < 27; u++) {
        const where = {};
        const free = [];
        for (let d = 1; d <= 9; d++) {
          if (UNITS[u].some(i => g[i] === d)) continue;
          const s = UNITS[u].filter(i => !g[i] && (c[i] & bit(d)));
          if (s.length >= 2 && s.length <= n) { where[d] = s; free.push(d); }
        }
        if (free.length < n) continue;
        const emptyCount = UNITS[u].filter(i => !g[i]).length;
        if (emptyCount <= n) continue;
        for (const ds of combos(free, n)) {
          const cs = new Set(); for (const d of ds) for (const i of where[d]) cs.add(i);
          if (cs.size !== n) continue;
          let dm = 0; for (const d of ds) dm |= bit(d);
          const set = [...cs].sort((a, b) => a - b);
          const elim = [];
          for (const i of set) for (const d of DIG[c[i] & ~dm]) elim.push([i, d]);
          if (!elim.length) continue;
          return mk(id, {
            elim, cells: set, units: [u], marks: set.flatMap(i => DIG[c[i] & dm].map(d => [i, d, 'a'])),
            short: `Hidden ${SUBSET_NAME[n]} ${ds.join('')} in ${unitName(u)}`,
            text: `In ${unitName(u)}, the digits ${digList(ds)} can only go in the ${n} cells ${cellList(set)}. ` +
              `Each of these ${n} digits must appear in ${unitName(u)}, and they have only these ${n} cells to share — so these cells ` +
              `must hold exactly ${digList(ds)}. Any other candidates in them are impossible. Remove ${groupElims(elim)}.`
          });
        }
      }
      return null;
    };
  }

  // ---------- fish (X-Wing, Swordfish, Jellyfish) ----------
  const FISH = { 2: 'X-Wing', 3: 'Swordfish', 4: 'Jellyfish' };
  function fish(n, id) {
    return function (g, c) {
      for (let d = 1; d <= 9; d++) {
        const m = bit(d);
        for (const rowsBase of [true, false]) {
          const lines = [];
          for (let l = 0; l < 9; l++) {
            const u = rowsBase ? l : 9 + l;
            if (UNITS[u].some(i => g[i] === d)) continue;
            let pos = 0;
            UNITS[u].forEach((i, k) => { if (!g[i] && (c[i] & m)) pos |= 1 << k; });
            const k = POP[pos];
            if (k >= 2 && k <= n) lines.push([l, pos]);
          }
          if (lines.length < n) continue;
          for (const set of combos(lines, n)) {
            let cover = 0; for (const [, p] of set) cover |= p;
            if (POP[cover] !== n) continue;
            const baseL = set.map(s => s[0]);
            const coverL = DIG[cover].map(x => x - 1);
            const elim = [];
            for (const x of coverL) {
              const u = rowsBase ? 9 + x : x;
              for (const i of UNITS[u]) {
                const bl = rowsBase ? ROW[i] : COL[i];
                if (!g[i] && (c[i] & m) && !baseL.includes(bl)) elim.push([i, d]);
              }
            }
            if (!elim.length) continue;
            const cells = [];
            for (const l of baseL) for (const i of UNITS[rowsBase ? l : 9 + l]) if (!g[i] && (c[i] & m)) cells.push(i);
            const bN = rowsBase ? 'rows' : 'columns', cN = rowsBase ? 'columns' : 'rows';
            const bs = digList(baseL.map(x => x + 1)), cs = digList(coverL.map(x => x + 1));
            const units = baseL.map(l => rowsBase ? l : 9 + l).concat(coverL.map(x => rowsBase ? 9 + x : x));
            return mk(id, {
              elim, cells, units, marks: cells.map(i => [i, d, 'a']),
              short: `${FISH[n]} on ${d} (${bN} ${bs})`,
              text: `Look at digit ${d}. In ${bN} ${bs} (the base), the ${d} can only go in cells that sit in ${cN} ${cs} (the cover): ${cellList(cells)}. ` +
                `Each of these ${n} ${bN} needs its own ${d}, and no two of them can share a ${cN.slice(0, -1)}. ` +
                `So these ${n} ${bN} put one ${d} in each of ${cN} ${cs}. Those ${cN} then already have their ${d}, ` +
                `so ${d} can be removed from every other cell in ${cN} ${cs}: ${groupElims(elim)}.`
            });
          }
        }
      }
      return null;
    };
  }

  // strong links for digit d: units where d has exactly 2 spots
  function strongLinks(g, c, d, onlyLines) {
    const m = bit(d), out = [];
    for (let u = 0; u < (onlyLines ? 18 : 27); u++) {
      if (UNITS[u].some(i => g[i] === d)) continue;
      const s = UNITS[u].filter(i => !g[i] && (c[i] & m));
      if (s.length === 2) out.push([u, s[0], s[1]]);
    }
    return out;
  }
  function elimSeeingBoth(g, c, d, a, b, skip) {
    const out = [], m = bit(d);
    for (let i = 0; i < 81; i++) if (!g[i] && (c[i] & m) && !skip.includes(i) && sees(i, a) && sees(i, b)) out.push([i, d]);
    return out;
  }

  function skyscraper(g, c) {
    for (let d = 1; d <= 9; d++) {
      for (const rowsBase of [true, false]) {
        const links = strongLinks(g, c, d, true).filter(([u]) => rowsBase ? u < 9 : u >= 9);
        const cross = rowsBase ? COL : ROW;
        for (let x = 0; x < links.length; x++) for (let y = x + 1; y < links.length; y++) {
          const [u1, a1, a2] = links[x], [u2, b1, b2] = links[y];
          for (const [p, q] of [[a1, a2], [a2, a1]]) for (const [r, s] of [[b1, b2], [b2, b1]]) {
            if (cross[p] !== cross[r] || cross[q] === cross[s]) continue;
            // p and r are the base (same cross line); q and s are the tops
            const elim = elimSeeingBoth(g, c, d, q, s, [p, q, r, s]);
            if (!elim.length) continue;
            const cells = [p, q, r, s];
            return mk('skyscraper', {
              elim, cells, units: [u1, u2], marks: [[q, d, 'a'], [s, d, 'a'], [p, d, 'b'], [r, d, 'b']],
              short: `Skyscraper on ${d}`,
              text: `Digit ${d}: in ${unitName(u1)} it can only be in ${cellName(p)} or ${cellName(q)}, and in ${unitName(u2)} only in ` +
                `${cellName(r)} or ${cellName(s)} — two towers. The base, ${cellName(p)} and ${cellName(r)}, share a ${rowsBase ? 'column' : 'row'}, so they can't both be ${d}. ` +
                `If ${cellName(p)} isn't ${d} then ${cellName(q)} is; if ${cellName(r)} isn't ${d} then ${cellName(s)} is. ` +
                `So at least one of the roofs, ${cellName(q)} and ${cellName(s)}, is ${d}, and any cell that sees both roofs can't be ${d}. Remove ${groupElims(elim)}.`
            });
          }
        }
      }
    }
    return null;
  }

  function twoStringKite(g, c) {
    for (let d = 1; d <= 9; d++) {
      const links = strongLinks(g, c, d, true);
      const rows = links.filter(l => l[0] < 9), cols = links.filter(l => l[0] >= 9);
      for (const [ru, r1, r2] of rows) for (const [cu, c1, c2] of cols) {
        if ([r1, r2].some(i => i === c1 || i === c2)) continue;
        for (const [rb, rf] of [[r1, r2], [r2, r1]]) for (const [cb, cf] of [[c1, c2], [c2, c1]]) {
          if (BOX[rb] !== BOX[cb] || BOX[rf] === BOX[rb] || BOX[cf] === BOX[cb]) continue;
          const t = ROW[cf] * 9 + COL[rf];
          if (g[t] || !(c[t] & bit(d)) || [r1, r2, c1, c2].includes(t)) continue;
          const elim = [[t, d]];
          return mk('twoStringKite', {
            elim, cells: [r1, r2, c1, c2], units: [ru, cu, 18 + BOX[rb]],
            marks: [[rf, d, 'a'], [cf, d, 'a'], [rb, d, 'b'], [cb, d, 'b']],
            short: `2-String Kite on ${d}`,
            text: `Digit ${d}: in ${unitName(ru)} it can only be in ${cellName(rb)} or ${cellName(rf)}; in ${unitName(cu)} only in ${cellName(cb)} or ${cellName(cf)}. ` +
              `${cellName(rb)} and ${cellName(cb)} are in the same box (box ${BOX[rb] + 1}) — the knot — so at most one of them is ${d}. ` +
              `That forces at least one of the far ends, ${cellName(rf)} or ${cellName(cf)}, to be ${d}. ` +
              `${cellName(t)} sees both far ends, so it can't be ${d}. Remove ${d} from ${cellName(t)}.`
          });
        }
      }
    }
    return null;
  }

  // ---------- wings ----------
  function xyWing(g, c) {
    const bi = []; for (let i = 0; i < 81; i++) if (!g[i] && POP[c[i]] === 2) bi.push(i);
    for (const p of bi) {
      const [x, y] = DIG[c[p]];
      const wings = bi.filter(i => i !== p && sees(i, p) && POP[c[i] & c[p]] === 1);
      for (const a of wings) for (const b of wings) {
        if (a === b) continue;
        if (!(c[a] & bit(x)) || !(c[b] & bit(y))) continue;
        const z = LOWD[c[a] & ~bit(x)];
        if (c[b] !== (bit(y) | bit(z)) || z === y) continue;
        const elim = elimSeeingBoth(g, c, z, a, b, [p, a, b]);
        if (!elim.length) continue;
        return mk('xyWing', {
          elim, cells: [p, a, b], units: [],
          marks: [[p, x, 'b'], [p, y, 'b'], [a, x, 'b'], [b, y, 'b'], [a, z, 'a'], [b, z, 'a']],
          short: `XY-Wing ${x}${y}${z}, pivot ${cellName(p)}`,
          text: `The pivot ${cellName(p)} can only be ${x} or ${y}. It sees two "pincers": ${cellName(a)} (${x} or ${z}) and ${cellName(b)} (${y} or ${z}). ` +
            `If the pivot is ${x}, then ${cellName(a)} can't be ${x}, so it's ${z}. If the pivot is ${y}, then ${cellName(b)} can't be ${y}, so it's ${z}. ` +
            `Either way one of the pincers is ${z}, so any cell that sees both pincers can't be ${z}. Remove ${groupElims(elim)}.`
        });
      }
    }
    return null;
  }

  function xyzWing(g, c) {
    for (let p = 0; p < 81; p++) {
      if (g[p] || POP[c[p]] !== 3) continue;
      const wings = [];
      for (const i of PEERS[p]) if (!g[i] && POP[c[i]] === 2 && (c[i] & c[p]) === c[i]) wings.push(i);
      for (let x = 0; x < wings.length; x++) for (let y = x + 1; y < wings.length; y++) {
        const a = wings[x], b = wings[y];
        if ((c[a] | c[b]) !== c[p] || POP[c[a] & c[b]] !== 1) continue;
        const z = LOWD[c[a] & c[b]];
        const elim = [];
        for (let i = 0; i < 81; i++) if (!g[i] && (c[i] & bit(z)) && seesAll(i, [p, a, b])) elim.push([i, z]);
        if (!elim.length) continue;
        const ds = DIG[c[p]];
        return mk('xyzWing', {
          elim, cells: [p, a, b], marks: [[p, z, 'a'], [a, z, 'a'], [b, z, 'a']],
          short: `XYZ-Wing on ${z}, pivot ${cellName(p)}`,
          text: `The pivot ${cellName(p)} holds ${digList(ds)}. It sees ${cellName(a)} (${digList(DIG[c[a]])}) and ${cellName(b)} (${digList(DIG[c[b]])}). ` +
            `Whatever the pivot is, one of the three cells must be ${z}: if the pivot isn't ${z}, it takes one pincer's other digit, forcing that pincer — or the other one — to ${z}. ` +
            `A cell that sees all three (pivot and both pincers) can't be ${z}. Remove ${groupElims(elim)}.`
        });
      }
    }
    return null;
  }

  function wWing(g, c) {
    const bi = []; for (let i = 0; i < 81; i++) if (!g[i] && POP[c[i]] === 2) bi.push(i);
    for (let x = 0; x < bi.length; x++) for (let y = x + 1; y < bi.length; y++) {
      const a = bi[x], b = bi[y];
      if (c[a] !== c[b] || sees(a, b)) continue;
      const [d1, d2] = DIG[c[a]];
      for (const [lk, other] of [[d1, d2], [d2, d1]]) {
        for (const [u, s1, s2] of strongLinks(g, c, lk, false)) {
          if ([s1, s2].some(i => i === a || i === b)) continue;
          let ok = false, la, lb;
          if (sees(s1, a) && sees(s2, b)) { ok = true; la = s1; lb = s2; }
          else if (sees(s2, a) && sees(s1, b)) { ok = true; la = s2; lb = s1; }
          if (!ok) continue;
          const elim = elimSeeingBoth(g, c, other, a, b, [a, b]);
          if (!elim.length) continue;
          return mk('wWing', {
            elim, cells: [a, b, la, lb], units: [u],
            marks: [[a, other, 'a'], [b, other, 'a'], [a, lk, 'b'], [b, lk, 'b'], [la, lk, 'b'], [lb, lk, 'b']],
            short: `W-Wing ${d1}${d2}`,
            text: `The twins ${cellName(a)} and ${cellName(b)} both contain only ${lk} and ${other}. The bridge: in ${unitName(u)}, ${lk} can only be in ${cellName(la)} or ${cellName(lb)}. ` +
              `If neither ${cellName(a)} nor ${cellName(b)} were ${other}, both would be ${lk} — then ${cellName(la)} (which sees ${cellName(a)}) and ` +
              `${cellName(lb)} (which sees ${cellName(b)}) could not be ${lk}, leaving ${unitName(u)} with no ${lk}. Impossible. ` +
              `So at least one of them is ${other}, and cells that see both can't be ${other}. Remove ${groupElims(elim)}.`
          });
        }
      }
    }
    return null;
  }

  // ---------- simple colouring ----------
  function simpleColoring(g, c) {
    for (let d = 1; d <= 9; d++) {
      const m = bit(d);
      const adj = new Map();
      for (const [, a, b] of strongLinks(g, c, d, false)) {
        if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set());
        adj.get(a).add(b); adj.get(b).add(a);
      }
      const color = new Map();
      for (const start of adj.keys()) {
        if (color.has(start)) continue;
        const comp = [start]; color.set(start, 0);
        for (let k = 0; k < comp.length; k++) for (const n of adj.get(comp[k])) if (!color.has(n)) { color.set(n, 1 - color.get(comp[k])); comp.push(n); }
        if (comp.length < 4) continue;
        const A = comp.filter(i => color.get(i) === 0), B = comp.filter(i => color.get(i) === 1);
        const marks = A.map(i => [i, d, 'a']).concat(B.map(i => [i, d, 'b']));
        const inComp = new Set(comp), links = [];   // the chain's links, for the picture
        for (const [x, ys] of adj) if (inComp.has(x)) for (const y of ys) if (x < y) links.push([x, y]);
        const intro = `Look at digit ${d} and its conjugate pairs — rows, columns or boxes where ${d} fits in exactly two cells, so one of the two must be ${d}. ` +
          `Chaining these pairs gives cells that alternate between two colours: green (${cellList(A)}) and blue (${cellList(B)}). ` +
          `Either every green cell is ${d} and no blue one is, or the other way round. `;
        // colour wrap
        for (const [S, name, other] of [[A, 'green', B], [B, 'blue', A]]) {
          let clash = null;
          for (let x = 0; x < S.length && !clash; x++) for (let y = x + 1; y < S.length; y++) if (sees(S[x], S[y])) { clash = [S[x], S[y]]; break; }
          if (clash) {
            return mk('simpleColoring', {
              elim: S.map(i => [i, d]), cells: comp, marks, links,
              short: `Simple Colouring on ${d} (wrap)`,
              text: intro + `Two ${name} cells, ${cellName(clash[0])} and ${cellName(clash[1])}, see each other — they can't both be ${d}, so ${name} is false. ` +
                `Remove ${d} from every ${name} cell; the ${name === 'green' ? 'blue' : 'green'} cells are all ${d}.`
            });
          }
        }
        // colour trap
        const elim = [];
        for (let i = 0; i < 81; i++) {
          if (g[i] || !(c[i] & m) || color.has(i)) continue;
          if (A.some(j => sees(i, j)) && B.some(j => sees(i, j))) elim.push([i, d]);
        }
        if (elim.length) {
          return mk('simpleColoring', {
            elim, cells: comp, marks, links,
            short: `Simple Colouring on ${d}`,
            text: intro + `${cellList(elim.map(e => e[0]))} ${elim.length > 1 ? 'each see' : 'sees'} both a green and a blue cell. ` +
              `Whichever colour turns out to be ${d}, ${elim.length > 1 ? 'they' : 'it'} would see a ${d}, so remove ${groupElims(elim)}.`
          });
        }
      }
    }
    return null;
  }

  // ---------- uniqueness ----------
  function uniqueRect(g, c) {
    for (let r1 = 0; r1 < 9; r1++) for (let r2 = r1 + 1; r2 < 9; r2++)
      for (let c1 = 0; c1 < 9; c1++) for (let c2 = c1 + 1; c2 < 9; c2++) {
        const sameBand = ((r1 / 3) | 0) === ((r2 / 3) | 0), sameStack = ((c1 / 3) | 0) === ((c2 / 3) | 0);
        if (sameBand === sameStack) continue; // must cover exactly two boxes
        const cs = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
        if (cs.some(i => g[i])) continue;
        const bis = cs.filter(i => POP[c[i]] === 2);
        if (bis.length !== 3 || c[bis[0]] !== c[bis[1]] || c[bis[0]] !== c[bis[2]]) continue;
        const m = c[bis[0]];
        const t = cs.find(i => !bis.includes(i));
        if ((c[t] & m) !== m) continue;
        const [a, b] = DIG[m];
        const elim = [[t, a], [t, b]];
        return mk('uniqueRect', {
          elim, cells: cs, marks: bis.flatMap(i => [[i, a, 'b'], [i, b, 'b']]),
          short: `Unique Rectangle ${a}${b}`,
          text: `${cellList(cs)} form a rectangle across two rows, two columns and two boxes. Three of the corners (${cellList(bis)}) can only be ${a} or ${b}. ` +
            `If ${cellName(t)} were also ${a} or ${b}, the four corners could swap ${a} and ${b} and the puzzle would have two solutions. ` +
            `A proper Sudoku has exactly one solution, so ${cellName(t)} must be one of its other candidates. Remove ${a} and ${b} from ${cellName(t)}.`
        });
      }
    return null;
  }

  function bug(g, c) {
    let three = -1;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const n = POP[c[i]];
      if (n === 2) continue;
      if (n === 3 && three < 0) { three = i; continue; }
      return null;
    }
    if (three < 0) return null;
    for (const d of DIG[c[three]]) {
      const cnt = UNITS[ROW[three]].filter(i => !g[i] && (c[i] & bit(d))).length;
      if (cnt === 3) {
        return mk('bug', {
          place: [[three, d]], cells: [three], units: [ROW[three]], marks: [[three, d, 'a']],
          short: `BUG+1: ${cellName(three)} = ${d}`,
          text: `Every unsolved cell has exactly two candidates except ${cellName(three)}, which has three. If ${cellName(three)} lost its extra digit, every candidate ` +
            `would appear exactly twice in each row, column and box — a "deadly pattern" that always has two solutions. ` +
            `The extra digit is the one that appears three times in ${unitName(ROW[three])}: ${d}. So ${cellName(three)} = ${d}.`
        });
      }
    }
    return null;
  }

  // ---------- XY-Chain ----------
  function xyChain(g, c) {
    const bi = []; for (let i = 0; i < 81; i++) if (!g[i] && POP[c[i]] === 2) bi.push(i);
    const MAX = 8;
    for (const s of bi) for (const z of DIG[c[s]]) {
      const start = LOWD[c[s] & ~bit(z)];
      const path = [s], vals = [start];
      let found = null;
      (function dfs(cur, v) {
        if (found || path.length >= MAX) return;
        for (const n of bi) {
          if (path.includes(n) || !sees(cur, n) || !(c[n] & bit(v))) continue;
          const nv = LOWD[c[n] & ~bit(v)];
          path.push(n); vals.push(nv);
          if (nv === z && path.length >= 4) {
            const elim = [];
            for (let i = 0; i < 81; i++) if (!g[i] && (c[i] & bit(z)) && !path.includes(i) && sees(i, s) && sees(i, n)) elim.push([i, z]);
            if (elim.length) { found = { path: path.slice(), vals: vals.slice(), elim }; return; }
          }
          dfs(n, nv);
          if (found) return;
          path.pop(); vals.pop();
        }
      })(s, start);
      if (found) {
        const { path: p, vals: v, elim } = found;
        const e = p[p.length - 1];
        let walk = `if ${cellName(s)} isn't ${z}, it is ${v[0]}`;
        for (let k = 1; k < p.length; k++) walk += `, so ${cellName(p[k])} is ${v[k]}`;
        return mk('xyChain', {
          elim, cells: p, marks: [[s, z, 'a'], [e, z, 'a']].concat(p.flatMap((i, k) => k ? [[i, v[k - 1], 'b']] : [])),
          short: `XY-Chain on ${z}`,
          text: `Follow a chain of two-candidate cells, each seeing the next: ${walk}. ` +
            `So if ${cellName(s)} isn't ${z}, then ${cellName(e)} is ${z} — at least one end of the chain is ${z}. ` +
            `Cells that see both ends can't be ${z}. Remove ${groupElims(elim)}.`
        });
      }
    }
    return null;
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- technique list (easiest first) ----------
  const TECHS = [
    { id: 'fullHouse', name: 'Full House', level: 0, find: fullHouse },
    { id: 'hiddenSingle', name: 'Hidden Single', level: 0, find: hiddenSingle },
    { id: 'nakedSingle', name: 'Naked Single', level: 0, find: nakedSingle },
    { id: 'pointing', name: 'Pointing', level: 1, find: pointing },
    { id: 'claiming', name: 'Claiming', level: 1, find: claiming },
    { id: 'nakedPair', name: 'Naked Pair', level: 1, find: nakedSubset(2, 'nakedPair') },
    { id: 'hiddenPair', name: 'Hidden Pair', level: 1, find: hiddenSubset(2, 'hiddenPair') },
    { id: 'nakedTriple', name: 'Naked Triple', level: 2, find: nakedSubset(3, 'nakedTriple') },
    { id: 'hiddenTriple', name: 'Hidden Triple', level: 2, find: hiddenSubset(3, 'hiddenTriple') },
    { id: 'xWing', name: 'X-Wing', level: 2, find: fish(2, 'xWing') },
    { id: 'nakedQuad', name: 'Naked Quad', level: 2, find: nakedSubset(4, 'nakedQuad') },
    { id: 'hiddenQuad', name: 'Hidden Quad', level: 2, find: hiddenSubset(4, 'hiddenQuad') },
    { id: 'skyscraper', name: 'Skyscraper', level: 3, find: skyscraper },
    { id: 'twoStringKite', name: '2-String Kite', level: 3, find: twoStringKite },
    { id: 'xyWing', name: 'XY-Wing', level: 3, find: xyWing },
    { id: 'xyzWing', name: 'XYZ-Wing', level: 3, find: xyzWing },
    { id: 'swordfish', name: 'Swordfish', level: 3, find: fish(3, 'swordfish') },
    { id: 'wWing', name: 'W-Wing', level: 3, find: wWing },
    { id: 'simpleColoring', name: 'Simple Colouring', level: 3, find: simpleColoring },
    { id: 'uniqueRect', name: 'Unique Rectangle', level: 3, find: uniqueRect },
    { id: 'bug', name: 'BUG+1', level: 3, find: bug },
    { id: 'jellyfish', name: 'Jellyfish', level: 3, find: fish(4, 'jellyfish') },
    { id: 'xyChain', name: 'XY-Chain', level: 3, find: xyChain }
  ];
  const TECH = {}; TECHS.forEach(t => { TECH[t.id] = t; });
  const SINGLES = ['fullHouse', 'hiddenSingle', 'nakedSingle'];

  /** First step a person would use. */
  function nextStep(g, c, maxLevel = 9) {
    for (const t of TECHS) {
      if (t.level > maxLevel) break;
      const s = t.find(g, c);
      if (s) { s.name = t.name; s.level = t.level; return s; }
    }
    return null;
  }

  /** Solves with techniques only. Returns {solved, level, used:{id:count}, steps}. */
  function grade(puzzle) {
    const g = Array.from(puzzle), c = basicCands(g);
    let level = 0, steps = 0;
    const used = {};
    for (;;) {
      if (g.every(v => v)) return { solved: true, level, used, steps };
      const s = nextStep(g, c);
      if (!s) return { solved: false, level: 4, used, steps };
      apply(g, c, s);
      used[s.id] = (used[s.id] || 0) + 1;
      if (s.level > level) level = s.level;
      steps++;
    }
  }

  // ---------- generator (used offline to build the puzzle bank) ----------
  function makePuzzle(rand) {
    const sol = randomSolution(rand);
    const g = sol.slice();
    const order = shuffle([...Array(41).keys()], rand); // symmetric pairs (cell, 80-cell)
    for (const i of order) {
      const j = 80 - i;
      const a = g[i], b = g[j];
      g[i] = 0; g[j] = 0;
      if (!isUnique(g)) { g[i] = a; g[j] = b; }
    }
    return { puzzle: g, solution: sol };
  }

  // ---------- transforms (each bank puzzle becomes many different-looking ones) ----------
  function transform(str, rand) {
    const perm = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rand);
    const bands = shuffle([0, 1, 2], rand), stacks = shuffle([0, 1, 2], rand);
    const rows = [], cols = [];
    for (const b of bands) for (const r of shuffle([0, 1, 2], rand)) rows.push(b * 3 + r);
    for (const s of stacks) for (const x of shuffle([0, 1, 2], rand)) cols.push(s * 3 + x);
    const tr = rand() < 0.5;
    const out = new Array(81);
    for (let r = 0; r < 9; r++) for (let x = 0; x < 9; x++) {
      let sr = rows[r], sc = cols[x];
      if (tr) { const t = sr; sr = sc; sc = t; }
      const v = +str[sr * 9 + sc];
      out[r * 9 + x] = v ? perm[v - 1] : 0;
    }
    return out;
  }

  const toStr = g => Array.from(g).join('');
  const fromStr = s => Array.from(s, ch => +ch || 0);

  const api = {
    ROW, COL, BOX, UNITS, PEERS, CU, sees, bit, POP, DIG, ALL,
    cellName, unitName, rng, shuffle, solve, isUnique, randomSolution, basicCands, apply,
    TECHS, TECH, SINGLES, nextStep, grade, makePuzzle, transform, toStr, fromStr
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SE = api;
})(typeof self !== 'undefined' ? self : this);
