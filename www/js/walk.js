/* Step-by-step visual walkthroughs for every technique.
   SW(step, g, c) → { roles: [[name, cells]], frames: [frame] }
   frame: { say, units, cells, src, marks, elim, place, lines, labels }
     lines:  [{ a, b, t, da, db }]  t = 'strong' (only two places), 'weak' (can't both be), 'arrow' (forces), 'sees', 'x'
             da/db: draw to that digit's note position instead of the cell centre
     labels: [[cell, 'BASE']] small tags drawn on the board */
(function () {
  const SE = (typeof self !== 'undefined' && self.SE) || require('./engine.js');
  const { ROW, COL, UNITS, DIG, sees, bit, cellName: N, unitName: U } = SE;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const list = cs => { const n = cs.map(N); return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
  const dl = ds => ds.length <= 1 ? ds.join('') : ds.slice(0, -1).join(', ') + ' and ' + ds[ds.length - 1];
  const uniq = a => [...new Set(a)];
  const F = (say, o) => Object.assign({ say, units: [], cells: [], src: [], marks: [], elim: [], place: [], lines: [], labels: [] }, o || {});
  const L = (a, b, t, da, db) => ({ a, b, t, da, db });
  const elimCells = st => uniq(st.elim.map(e => e[0]));
  const lineOf = (a, b) => ROW[a] === ROW[b] ? ROW[a] : COL[a] === COL[b] ? 9 + COL[a] : -1;
  const seesLines = (targets, srcs, d) => targets.flatMap(t => srcs.map(s => L(t, s, 'sees', d, d)));
  const removeText = st => {
    const byD = {};
    for (const [i, d] of st.elim) (byD[d] = byD[d] || []).push(i);
    return Object.keys(byD).map(d => `${d} from ${list(byD[d])}`).join('; ');
  };
  // along a line: arrows from the pattern to the farthest cleared cell on each side
  function sweep(spots, targets, d) {
    if (!targets.length) return [];
    const key = lineOf(spots[0], targets[0]) < 9 ? COL : ROW;
    const lo = Math.min(...spots.map(i => key[i])), hi = Math.max(...spots.map(i => key[i]));
    const out = [];
    const left = targets.filter(i => key[i] < lo), right = targets.filter(i => key[i] > hi);
    const from = v => spots.find(i => key[i] === v);
    if (left.length) out.push(L(from(lo), left.reduce((m, i) => key[i] < key[m] ? i : m), 'arrow', d, d));
    if (right.length) out.push(L(from(hi), right.reduce((m, i) => key[i] > key[m] ? i : m), 'arrow', d, d));
    return out;
  }
  const chainLines = (cells, t) => cells.slice(1).map((x, k) => L(cells[k], x, t));

  const B = {};

  B.fullHouse = (st) => {
    const u = st.units[0], e = st.cells[0], d = st.place[0][1];
    return {
      roles: [['Empty cell', [e]]],
      frames: [
        F(`${cap(U(u))} already has 8 digits. Only one cell is empty: ${N(e)}.`, { units: [u], cells: [e] }),
        F(`Which digit from 1 to 9 is missing in ${U(u)}? Only ${d}. So ${N(e)} = ${d}.`, { units: [u], place: st.place })
      ]
    };
  };

  B.hiddenSingle = (st, g) => {
    const u = st.units[0], [i, d] = st.place[0];
    const lines = [];
    for (const p of st.src) {
      const blocked = UNITS[u].filter(j => !g[j] && j !== i && sees(p, j));
      if (!blocked.length) continue;
      const aligned = blocked.filter(j => ROW[j] === ROW[p] || COL[j] === COL[p]);
      const far = (aligned.length ? aligned : blocked).reduce((m, j) =>
        Math.abs(ROW[j] - ROW[p]) + Math.abs(COL[j] - COL[p]) > Math.abs(ROW[m] - ROW[p]) + Math.abs(COL[m] - COL[p]) ? j : m);
      lines.push(L(p, far, 'arrow'));
    }
    return {
      roles: [['Answer cell', [i]], [`The ${d}s that block`, st.src]],
      frames: [
        F(`Pick digit ${d} and look at ${U(u)}. It has no ${d} yet, so one of its empty cells must be ${d}.`, { units: [u] }),
        F(`Every ${d} already on the board blocks its own row, column and box. Follow the arrows: each one rules out cells of ${U(u)}.`, { units: [u], src: st.src, lines }),
        F(`Only ${N(i)} is left in ${U(u)}. So ${N(i)} = ${d}.`, { units: [u], src: st.src, place: st.place, lines })
      ]
    };
  };

  B.nakedSingle = (st) => {
    const [i, d] = st.place[0];
    return {
      roles: [['The cell', [i]]],
      frames: [
        F(`Look at ${N(i)}. Check its row, column and box (shaded).`, { units: st.units, cells: [i] }),
        F(`Together they already rule out every digit except ${d}. Only one note is left, so ${N(i)} = ${d}.`, { units: st.units, place: st.place })
      ]
    };
  };

  B.pointing = (st) => {
    const [box, line] = st.units, d = st.marks[0][1], spots = st.cells, tg = elimCells(st);
    const arrows = sweep(spots, tg, d);
    return {
      roles: [[`Locked ${d}s`, spots], ['Cleared cells', tg]],
      frames: [
        F(`Look inside ${U(box)} at digit ${d}. It fits only in ${list(spots)}.`, { units: [box], marks: st.marks }),
        F(`All of them sit on ${U(line)}. Wherever ${U(box)} puts its ${d}, it is on ${U(line)} — the box <b>points</b> along the line (arrows).`,
          { units: [box, line], marks: st.marks, lines: arrows }),
        F(`${cap(U(line))} can only have one ${d}, and it will come from ${U(box)}. Remove ${removeText(st)}.`,
          { units: [line], marks: st.marks, elim: st.elim, lines: arrows })
      ]
    };
  };

  B.claiming = (st) => {
    const [line, box] = st.units, d = st.marks[0][1], spots = st.cells, tg = elimCells(st);
    return {
      roles: [[`Locked ${d}s`, spots], ['Cleared cells', tg]],
      frames: [
        F(`Look along ${U(line)} at digit ${d}. It fits only in ${list(spots)}.`, { units: [line], marks: st.marks, lines: chainLines(spots, 'strong') }),
        F(`All of them are inside ${U(box)}. ${cap(U(line))} must get its ${d} here, so ${U(box)}'s ${d} is one of these cells — the line <b>claims</b> it.`,
          { units: [line, box], marks: st.marks }),
        F(`No other cell of ${U(box)} can be ${d}. Remove ${removeText(st)}.`,
          { units: [box], marks: st.marks, elim: st.elim, lines: seesLines(tg, [spots[0]], d).slice(0, 4) })
      ]
    };
  };

  function nakedSub(kind) {
    return (st) => {
      const u = st.units[0], set = st.cells, ds = uniq(st.marks.map(m => m[1])).sort(), tag = kind.toUpperCase();
      return {
        roles: [[`The ${kind}`, set], ['Cleared cells', elimCells(st)]],
        frames: [
          F(`In ${U(u)}, look at ${list(set)}. Between them they only have the notes ${dl(ds)}.`,
            { units: [u], marks: st.marks, labels: set.map(i => [i, tag]) }),
          F(`${set.length} cells, ${set.length} digits: these cells will use up ${dl(ds)} (we don't know the order yet, and we don't need to).`,
            { units: [u], marks: st.marks, labels: set.map(i => [i, tag]), lines: chainLines(set, 'strong') }),
          F(`So no other cell in ${U(u)} can be ${ds.join(' or ')}. Remove ${removeText(st)}.`,
            { units: [u], marks: st.marks, elim: st.elim, labels: set.map(i => [i, tag]) })
        ]
      };
    };
  }
  B.nakedPair = nakedSub('pair'); B.nakedTriple = nakedSub('triple'); B.nakedQuad = nakedSub('quad');

  function hiddenSub() {
    return (st) => {
      const u = st.units[0], set = st.cells, ds = uniq(st.marks.map(m => m[1])).sort();
      return {
        roles: [['Booked cells', set]],
        frames: [
          F(`In ${U(u)}, find every place where ${dl(ds)} can go.`, { units: [u], marks: st.marks }),
          F(`${dl(ds)} fit only in ${list(set)} — nowhere else in ${U(u)}. So these ${set.length} cells are <b>booked</b> for these ${set.length} digits.`,
            { units: [u], marks: st.marks, labels: set.map(i => [i, 'BOOKED']) }),
          F(`A booked cell can't be anything else. Remove its other notes: ${removeText(st)}.`,
            { units: [u], marks: st.marks, elim: st.elim, labels: set.map(i => [i, 'BOOKED']) })
        ]
      };
    };
  }
  B.hiddenPair = B.hiddenTriple = B.hiddenQuad = hiddenSub();

  function fishWalk(st) {
    const n = st.units.length / 2, base = st.units.slice(0, n), cover = st.units.slice(n), d = st.marks[0][1];
    const rows = base[0] < 9, bN = rows ? 'rows' : 'columns', cN = rows ? 'columns' : 'rows';
    const nums = us => dl(us.map(u => (u % 9) + 1));
    const along = base.flatMap(u => chainLines(st.cells.filter(i => UNITS[u].includes(i)), 'strong'));
    const tg = elimCells(st);
    let pic = along, how;
    if (n === 2) {
      const [r1, r2] = base.map(u => st.cells.filter(i => UNITS[u].includes(i)));
      const opp = (i, others) => others.find(j => (rows ? COL[j] : ROW[j]) !== (rows ? COL[i] : ROW[i]));
      pic = along.concat([L(r1[0], opp(r1[0], r2), 'x', d, d), L(r1[1], opp(r1[1], r2), 'x', d, d)]);
      how = `${cap(U(base[0]))} takes one corner and ${U(base[1])} takes the <b>opposite</b> corner — like an <b>X</b>. Either way, both ${cN} get their ${d} from these ${bN}.`;
    } else {
      how = `Each of these ${n} ${bN} puts its ${d} in a different one of these ${n} ${cN}. So all ${n} ${cN} get their ${d} from these ${bN}.`;
    }
    const clear = tg.map(t => {
      const src = st.cells.find(i => (rows ? COL[i] === COL[t] : ROW[i] === ROW[t]));
      return L(src, t, 'arrow', d, d);
    });
    return {
      roles: [[`Base ${bN} ${nums(base)}`, base.flatMap(u => UNITS[u])], [`Cover ${cN} ${nums(cover)}`, cover.flatMap(u => UNITS[u])], ['Corners', st.cells], ['Cleared cells', tg]],
      frames: [
        F(`Look only at digit ${d}. In ${bN} ${nums(base)} (the <b>base</b>), ${d} has just ${n === 2 ? 'two' : '2 or 3'} places each.`,
          { units: base, marks: st.marks, lines: along }),
        F(`These places line up in ${cN} ${nums(cover)} (the <b>cover</b>). ${how}`, { units: base.concat(cover), marks: st.marks, lines: pic }),
        F(`So the rest of ${cN} ${nums(cover)} can't have ${d}. Remove ${removeText(st)}.`,
          { units: cover, marks: st.marks, elim: st.elim, lines: clear })
      ]
    };
  }
  B.xWing = B.swordfish = B.jellyfish = fishWalk;

  B.skyscraper = (st) => {
    const d = st.marks[0][1];
    const roofs = st.marks.filter(m => m[2] === 'a').map(m => m[0]), bases = st.marks.filter(m => m[2] === 'b').map(m => m[0]);
    const [u1, u2] = st.units;
    const p = bases.find(i => UNITS[u1].includes(i)), r = bases.find(i => i !== p);
    const q = roofs.find(i => UNITS[u1].includes(i)), s = roofs.find(i => i !== q);
    const cross = lineOf(p, r), tg = elimCells(st);
    const towers = [L(p, q, 'strong', d, d), L(r, s, 'strong', d, d)];
    const lab = [[p, 'BASE'], [r, 'BASE'], [q, 'ROOF'], [s, 'ROOF']];
    return {
      roles: [['Base', [p, r]], ['Roofs', [q, s]], ['Cleared cells', tg]],
      frames: [
        F(`Digit ${d}. ${cap(U(u1))} has ${d} in only two places (${N(p)}, ${N(q)}), and so does ${U(u2)} (${N(r)}, ${N(s)}). These are the two <b>towers</b>.`,
          { units: [u1, u2], marks: st.marks, lines: towers }),
        F(`<b>Base:</b> ${N(p)} and ${N(r)} stand on the same ground — ${U(cross)}. They can't both be ${d}.`,
          { units: [cross], marks: st.marks, lines: towers.concat([L(p, r, 'weak', d, d)]), labels: [[p, 'BASE'], [r, 'BASE']] }),
        F(`<b>Roofs:</b> ${N(q)} and ${N(s)}. In the tower whose base isn't ${d}, the roof must be ${d}. So <b>at least one roof is ${d}</b>.`,
          { marks: st.marks, lines: [L(p, q, 'arrow', d, d), L(r, s, 'arrow', d, d), L(p, r, 'weak', d, d)], labels: lab }),
        F(`Any cell that sees <b>both roofs</b> can't be ${d}. Remove ${removeText(st)}.`,
          { marks: st.marks, elim: st.elim, lines: seesLines(tg, [q, s], d), labels: [[q, 'ROOF'], [s, 'ROOF']] })
      ]
    };
  };

  B.twoStringKite = (st) => {
    const d = st.marks[0][1], [ru, cu, bx] = st.units;
    const ends = st.marks.filter(m => m[2] === 'a').map(m => m[0]), knot = st.marks.filter(m => m[2] === 'b').map(m => m[0]);
    const rb = knot.find(i => UNITS[ru].includes(i)), cb = knot.find(i => i !== rb);
    const rf = ends.find(i => UNITS[ru].includes(i)), cf = ends.find(i => i !== rf);
    const t = st.elim[0][0];
    const strings = [L(rb, rf, 'strong', d, d), L(cb, cf, 'strong', d, d)];
    return {
      roles: [['Knot', [rb, cb]], ['Far ends', [rf, cf]], ['Target', [t]]],
      frames: [
        F(`Digit ${d}. ${cap(U(ru))} has ${d} in only two places (${N(rb)}, ${N(rf)}) — the first <b>string</b>. ${cap(U(cu))} also has only two (${N(cb)}, ${N(cf)}) — the second string.`,
          { units: [ru, cu], marks: st.marks, lines: strings }),
        F(`<b>Knot:</b> ${N(rb)} and ${N(cb)} are in the same box (${U(bx)}). They can't both be ${d}.`,
          { units: [bx], marks: st.marks, lines: strings.concat([L(rb, cb, 'weak', d, d)]), labels: [[rb, 'KNOT'], [cb, 'KNOT']] }),
        F(`<b>Far ends:</b> ${N(rf)} and ${N(cf)}. If a knot cell isn't ${d}, the far end of its string is. So <b>at least one far end is ${d}</b>.`,
          { marks: st.marks, lines: [L(rb, rf, 'arrow', d, d), L(cb, cf, 'arrow', d, d), L(rb, cb, 'weak', d, d)], labels: [[rb, 'KNOT'], [cb, 'KNOT'], [rf, 'END'], [cf, 'END']] }),
        F(`${N(t)} is where the far ends' row and column cross, so it sees both. Remove ${d} from ${N(t)}.`,
          { units: [ROW[t], 9 + COL[t]], marks: st.marks, elim: st.elim, lines: seesLines([t], [rf, cf], d), labels: [[rf, 'END'], [cf, 'END']] })
      ]
    };
  };

  B.xyWing = (st, g, c) => {
    const [p, a, b] = st.cells, z = st.elim[0][1];
    const x = st.marks.find(m => m[0] === a && m[2] === 'b')[1], y = st.marks.find(m => m[0] === b && m[2] === 'b')[1];
    const tg = elimCells(st), lab = [[p, 'PIVOT'], [a, 'WING'], [b, 'WING']];
    return {
      roles: [['Pivot', [p]], ['Wings', [a, b]], ['Cleared cells', tg]],
      frames: [
        F(`<b>Pivot:</b> ${N(p)} has only two notes, ${x} and ${y}.`, { cells: [p], marks: [[p, x, 'b'], [p, y, 'b']], labels: [[p, 'PIVOT']] }),
        F(`<b>Wings:</b> ${N(a)} (${x} or ${z}) and ${N(b)} (${y} or ${z}). Both see the pivot, and both have ${z}.`,
          { marks: st.marks, lines: [L(p, a, 'weak'), L(p, b, 'weak')], labels: lab }),
        F(`If the pivot is ${x}, ${N(a)} loses ${x} and becomes ${z}. If the pivot is ${y}, ${N(b)} becomes ${z}. Either way, <b>one wing is ${z}</b>.`,
          { marks: st.marks, lines: [L(p, a, 'arrow', x, z), L(p, b, 'arrow', y, z)], labels: lab }),
        F(`A cell that sees both wings can't be ${z}. Remove ${removeText(st)}.`,
          { marks: st.marks, elim: st.elim, lines: seesLines(tg, [a, b], z), labels: lab })
      ]
    };
  };

  B.xyzWing = (st, g, c) => {
    const [p, a, b] = st.cells, z = st.marks[0][1], tg = elimCells(st), lab = [[p, 'PIVOT'], [a, 'WING'], [b, 'WING']];
    return {
      roles: [['Pivot', [p]], ['Wings', [a, b]], ['Cleared cells', tg]],
      frames: [
        F(`<b>Pivot:</b> ${N(p)} has three notes: ${dl(DIG[c[p]])}.`, { cells: [p], labels: [[p, 'PIVOT']] }),
        F(`<b>Wings:</b> ${N(a)} (${dl(DIG[c[a]])}) and ${N(b)} (${dl(DIG[c[b]])}). Both see the pivot, and all three share ${z}.`,
          { marks: st.marks, lines: [L(p, a, 'weak'), L(p, b, 'weak')], labels: lab }),
        F(`If the pivot is ${z}, fine. If not, it is one of its other digits — and that forces a wing to be ${z}. So <b>one of the three cells is ${z}</b>.`,
          { marks: st.marks, lines: [L(p, a, 'arrow', null, z), L(p, b, 'arrow', null, z)], labels: lab }),
        F(`A cell that sees <b>all three</b> can't be ${z} (it is usually in the pivot's box). Remove ${removeText(st)}.`,
          { marks: st.marks, elim: st.elim, lines: seesLines(tg, [p, a, b], z), labels: lab })
      ]
    };
  };

  B.wWing = (st) => {
    const [a, b, la, lb] = st.cells, u = st.units[0];
    const other = st.marks.find(m => m[2] === 'a')[1], lk = st.marks.find(m => m[0] === la)[1], tg = elimCells(st);
    const lab = [[a, 'TWIN'], [b, 'TWIN'], [la, 'BRIDGE'], [lb, 'BRIDGE']];
    return {
      roles: [['Twins', [a, b]], ['Bridge', [la, lb]], ['Cleared cells', tg]],
      frames: [
        F(`<b>Twins:</b> ${N(a)} and ${N(b)} both have only ${lk} and ${other}. They don't see each other.`,
          { marks: st.marks.filter(m => m[0] === a || m[0] === b), labels: [[a, 'TWIN'], [b, 'TWIN']] }),
        F(`<b>Bridge:</b> in ${U(u)}, ${lk} fits only in ${N(la)} and ${N(lb)}. ${N(la)} sees ${N(a)}, and ${N(lb)} sees ${N(b)}.`,
          { units: [u], marks: st.marks, lines: [L(la, lb, 'strong', lk, lk), L(a, la, 'weak', lk, lk), L(b, lb, 'weak', lk, lk)], labels: lab }),
        F(`If both twins were ${lk}, neither bridge cell could be ${lk} — and ${U(u)} would have no ${lk}. Impossible. So <b>at least one twin is ${other}</b>.`,
          { units: [u], marks: st.marks, lines: [L(a, la, 'arrow', lk, lk), L(b, lb, 'arrow', lk, lk), L(la, lb, 'strong', lk, lk)], labels: lab }),
        F(`Cells that see both twins can't be ${other}. Remove ${removeText(st)}.`,
          { marks: st.marks, elim: st.elim, lines: seesLines(tg, [a, b], other), labels: [[a, 'TWIN'], [b, 'TWIN']] })
      ]
    };
  };

  B.simpleColoring = (st) => {
    const d = st.marks[0][1];
    const A = st.marks.filter(m => m[2] === 'a').map(m => m[0]), Bl = st.marks.filter(m => m[2] === 'b').map(m => m[0]);
    const links = (st.links || []).map(([x, y]) => L(x, y, 'strong', d, d));
    const neutral = st.marks.map(m => [m[0], m[1], 'b']);
    const tg = elimCells(st), wrap = tg.every(i => A.includes(i) || Bl.includes(i));
    let last;
    if (wrap) {
      const bad = A.includes(tg[0]) ? A : Bl, name = bad === A ? 'green' : 'blue';
      let pair = null;
      for (let x = 0; x < bad.length && !pair; x++) for (let y = x + 1; y < bad.length; y++) if (sees(bad[x], bad[y])) { pair = [bad[x], bad[y]]; break; }
      last = F(`Two <b>${name}</b> cells, ${N(pair[0])} and ${N(pair[1])}, see each other — they can't both be ${d}. So ${name} is the wrong colour. Remove ${d} from every ${name} cell.`,
        { marks: st.marks, elim: st.elim, lines: links.concat([L(pair[0], pair[1], 'sees', d, d)]) });
    } else {
      const ls = tg.flatMap(t => [L(t, A.find(j => sees(t, j)), 'sees', d, d), L(t, Bl.find(j => sees(t, j)), 'sees', d, d)]);
      last = F(`${list(tg)} ${tg.length > 1 ? 'each see' : 'sees'} a <b>green</b> and a <b>blue</b> cell. One of them is ${d} for sure, so ${tg.length > 1 ? 'they' : 'it'} can't be ${d}. Remove ${removeText(st)}.`,
        { marks: st.marks, elim: st.elim, lines: links.concat(ls) });
    }
    return {
      roles: [['Green', A], ['Blue', Bl], ['Cleared cells', tg]],
      frames: [
        F(`Digit ${d}. Find rows, columns and boxes where ${d} has only <b>two</b> places — one of the two must be ${d}. Join these pairs into a chain.`,
          { marks: neutral, lines: links }),
        F(`Colour the chain: green, blue, green, blue… Along each link one cell is ${d} and the other isn't, so <b>either all greens or all blues are ${d}</b>.`,
          { marks: st.marks, lines: links }),
        last
      ]
    };
  };

  B.uniqueRect = (st) => {
    const cs = st.cells, t = st.elim[0][0], bis = cs.filter(i => i !== t), [a, b] = uniq(st.marks.map(m => m[1])).sort();
    const [c0, c1, c2, c3] = cs;
    const rect = [L(c0, c1, 'weak'), L(c1, c3, 'weak'), L(c3, c2, 'weak'), L(c2, c0, 'weak')];
    return {
      roles: [[`Corners (${a}/${b})`, bis], ['4th corner', [t]]],
      frames: [
        F(`${list(cs)} form a <b>rectangle</b>: 2 rows, 2 columns and exactly 2 boxes.`, { cells: cs, lines: rect }),
        F(`Three corners (${list(bis)}) have only ${a} and ${b}.`, { marks: st.marks, lines: rect, labels: bis.map(i => [i, a + '/' + b]) }),
        F(`If the 4th corner ${N(t)} were also only ${a} or ${b}, you could swap ${a}↔${b} in all four corners and the grid would still work — <b>two solutions</b>. A real Sudoku has one.`,
          { marks: st.marks, lines: rect.concat([L(c0, c3, 'x'), L(c1, c2, 'x')]), labels: bis.map(i => [i, a + '/' + b]).concat([[t, '4TH']]) }),
        F(`So ${N(t)} must be one of its other digits. Remove ${a} and ${b} from ${N(t)}.`,
          { marks: st.marks, elim: st.elim, lines: rect, labels: [[t, '4TH']] })
      ]
    };
  };

  B.bug = (st, g, c) => {
    const [i, d] = st.place[0], row = st.units[0];
    const inRow = UNITS[row].filter(j => !g[j] && (c[j] & bit(d)));
    return {
      roles: [['The 3-note cell', [i]]],
      frames: [
        F(`Every empty cell has exactly two notes — except ${N(i)}, which has three.`, { cells: [i], labels: [[i, '3 NOTES']] }),
        F(`Count each digit in ${U(row)}: every digit appears twice, except ${d}, which appears <b>three</b> times.`,
          { units: [row], marks: inRow.map(j => [j, d, 'a']), labels: [[i, '3 NOTES']] }),
        F(`Without that extra ${d}, the whole grid would have two solutions. So the extra digit is the answer: ${N(i)} = ${d}.`,
          { units: [row], place: st.place })
      ]
    };
  };

  B.xyChain = (st, g, c) => {
    const path = st.cells, z = st.marks[0][1], s = path[0], e = path[path.length - 1], tg = elimCells(st);
    const vals = []; let v = DIG[c[s]].find(x => x !== z);
    for (let k = 0; k < path.length; k++) { vals.push(v); if (k + 1 < path.length) v = DIG[c[path[k + 1]]].find(x => x !== v); }
    const arrows = path.slice(1).map((x, k) => L(path[k], x, 'arrow', vals[k], vals[k + 1]));
    const lab = [[s, 'START'], [e, 'END']];
    return {
      roles: [['Start', [s]], ['End', [e]], ['Chain', path]],
      frames: [
        F(`A <b>chain</b> of cells with two notes each, from ${N(s)} to ${N(e)}. Each cell sees the next one.`,
          { cells: path, lines: chainLines(path, 'weak'), labels: lab }),
        F(`Suppose ${N(s)} is <b>not</b> ${z}. Then it is ${vals[0]}, which forces the next cell, and so on along the arrows: ` +
          path.slice(1).map((x, k) => `${N(x)} = ${vals[k + 1]}`).join(', ') + '.',
          { marks: st.marks, lines: arrows, labels: lab }),
        F(`So if the start isn't ${z}, the end is ${z}. <b>One end of the chain is always ${z}.</b>`, { marks: [[s, z, 'a'], [e, z, 'a']], lines: arrows, labels: lab }),
        F(`Cells that see both ends can't be ${z}. Remove ${removeText(st)}.`,
          { marks: [[s, z, 'a'], [e, z, 'a']], elim: st.elim, lines: seesLines(tg, [s, e], z), labels: lab })
      ]
    };
  };

  function SW(st, g, c) {
    const b = B[st.id];
    if (!b) return { roles: [], frames: [F(st.text, st)] };
    const w = b(st, g, c);
    w.roles = w.roles.filter(r => r[1] && r[1].length);
    return w;
  }
  if (typeof self !== 'undefined') self.SW = SW;
  if (typeof module !== 'undefined') module.exports = SW;
})();
