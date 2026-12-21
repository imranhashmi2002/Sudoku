/* Sudoku app: play, hints, lessons, stats, settings. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LEVELS = ['easy', 'medium', 'hard', 'expert'];
  const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
  const LEVEL_INFO = {
    easy: 'Singles only', medium: 'Pointing, claiming, pairs',
    hard: 'Triples, quads, X-Wing', expert: 'Wings, fish, chains'
  };
  const bit = SE.bit;

  // ---------- storage ----------
  const store = {
    get(k, def) { try { const v = localStorage.getItem('sd.' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem('sd.' + k, JSON.stringify(v)); } catch (e) { /* full */ } },
    del(k) { try { localStorage.removeItem('sd.' + k); } catch (e) { /* ignore */ } }
  };
  const DEFAULTS = { theme: 'system', autoCheck: true, limit: true, autoRemove: true, hlArea: true, hlSame: true, hlDup: true, timer: true, vibrate: true, awake: false };
  const set = Object.assign({}, DEFAULTS, store.get('settings', {}));
  const saveSettings = () => store.set('settings', set);
  const learned = store.get('learned', {});

  // ---------- theme ----------
  const darkQuery = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const dark = set.theme === 'dark' || (set.theme === 'system' && darkQuery && darkQuery.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try { if (window.Android && Android.setDark) Android.setDark(dark); } catch (e) { /* ignore */ }
  }
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);
  applyTheme();

  // ---------- keep the screen on ----------
  let wakeLock = null;
  function applyAwake() {
    const on = !!set.awake;
    try { if (window.Android && Android.keepAwake) { Android.keepAwake(on); return; } } catch (e) { /* ignore */ }
    try {   // browser fallback
      if (on && !wakeLock && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(l => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }).catch(() => {});
      if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
    } catch (e) { /* ignore */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && set.awake) applyAwake(); });
  applyAwake();
  function toggleAwake() {
    set.awake = !set.awake; saveSettings(); applyAwake(); renderAwake();
    toast(set.awake ? 'Screen stays on' : 'Screen turns off as normal');
  }
  function renderAwake() {
    const b = document.getElementById('awakeBtn'); if (!b) return;
    b.classList.toggle('on', !!set.awake);
    b.setAttribute('aria-label', set.awake ? 'Screen stays on (tap to turn off)' : 'Keep screen on');
  }

  function buzz(ms) {
    if (!set.vibrate) return;
    try { if (window.Android && Android.vibrate) Android.vibrate(String(ms)); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }
  let toastT;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- navigation ----------
  const stack = ['home'];
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    if (id === 'home') refreshHome();
    if (id === 'learn') renderLearn();
    if (id === 'stats') renderStats();
    if (id === 'settings') renderSettings();
    timerTick();
  }
  function go(id) { stack.push(id); show(id); }
  function back() {
    if (!$('dialog').classList.contains('hidden')) return closeDialog();
    if (!$('sheet').classList.contains('hidden')) return closeSheet();
    if (stack.length <= 1) return false;
    const leaving = stack.pop();
    if (leaving === 'game') {
      // a lesson opened from a game: go back to that game
      if (S && S.mode === 'lesson' && S.returnTo && stack[stack.length - 1] === 'game') {
        S = S.returnTo; S.hl = null; S.paused = false;
        show('game'); $('hintCard').classList.add('hidden'); layoutForMode(); renderAll();
        return true;
      }
      leaveGame();
    }
    show(stack[stack.length - 1]);
    return true;
  }
  window.handleBack = () => back() !== false;
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', back));

  // ---------- sheet & dialog ----------
  function openSheet(html) { $('sheetBody').classList.remove('tall'); $('sheetBody').innerHTML = html; $('sheet').classList.remove('hidden'); }
  function closeSheet() { $('sheet').classList.add('hidden'); }
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  let dialogDone = null;
  function openDialog(html, buttons) {
    $('dialogBody').innerHTML = html + '<div class="row">' + buttons.map((b, i) =>
      `<button class="cbtn ${b.primary ? 'primary' : ''}" data-i="${i}">${b.label}</button>`).join('') + '</div>';
    $('dialog').classList.remove('hidden');
    $('dialogBody').querySelectorAll('[data-i]').forEach(el => el.addEventListener('click', () => {
      closeDialog(); const b = buttons[+el.dataset.i]; if (b.action) b.action();
    }));
    dialogDone = buttons.find(b => b.cancel);
  }
  function closeDialog() { $('dialog').classList.add('hidden'); }

  // ---------- state ----------
  // S: the board shown on the game screen (a real game or a lesson)
  let S = null;
  const blank = () => ({ mode: 'play', level: 'easy', givens: [], sol: [], vals: [], notes: new Array(81).fill(0),
    mistakes: 0, time: 0, done: false, undo: [], sel: -1, notesMode: false, paused: false, hl: null });

  function fmtTime(s) {
    s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0');
  }

  // ---------- stats ----------
  const emptyStat = () => ({ started: 0, won: 0, best: 0, total: 0, streak: 0, bestStreak: 0, noMistake: 0 });
  const stats = store.get('stats', {});
  LEVELS.forEach(l => { stats[l] = Object.assign(emptyStat(), stats[l] || {}); });
  const saveStats = () => store.set('stats', stats);

  // ---------- new game ----------
  function newGame(level) {
    const list = SD.bank[level];
    const r = SE.rng((Math.random() * 4294967296) >>> 0);
    const g = SE.transform(list[(r() * list.length) | 0], r);
    const sol = SE.solve(g, 1).solution;
    S = blank();
    S.level = level; S.givens = g.map(v => v > 0); S.vals = g.slice(); S.sol = sol;
    stats[level].started++; saveStats();
    openGameScreen();
    saveGame();
  }

  function saveGame() {
    if (!S || S.mode !== 'play') return;
    if (S.done) { store.del('game'); return; }
    store.set('game', {
      level: S.level, givens: S.givens.map(b => b ? 1 : 0).join(''), sol: S.sol.join(''),
      vals: S.vals.join(''), notes: Array.from(S.notes), mistakes: S.mistakes, time: Math.floor(S.time), notesMode: S.notesMode
    });
  }
  function loadGame() {
    const d = store.get('game', null);
    if (!d || !d.sol) return null;
    const s = blank();
    s.level = d.level; s.givens = Array.from(d.givens, c => c === '1'); s.sol = SE.fromStr(d.sol);
    s.vals = SE.fromStr(d.vals); s.notes = d.notes.slice(); s.mistakes = d.mistakes; s.time = d.time; s.notesMode = !!d.notesMode;
    return s;
  }

  function refreshHome() {
    const d = store.get('game', null);
    const btn = $('continueBtn');
    if (d && d.sol) {
      btn.classList.remove('hidden');
      $('continueInfo').textContent = LEVEL_NAME[d.level] + ' · ' + fmtTime(d.time);
    } else btn.classList.add('hidden');
    $('newGameBtn').classList.toggle('primary', btn.classList.contains('hidden'));
  }
  $('continueBtn').addEventListener('click', () => { const s = loadGame(); if (s) { S = s; openGameScreen(); } });
  $('newGameBtn').addEventListener('click', chooseLevel);
  function chooseLevel() {
    openSheet('<h3>Choose difficulty</h3>' + LEVELS.map(l =>
      `<button class="opt" data-level="${l}">${LEVEL_NAME[l]}<span>${LEVEL_INFO[l]}</span></button>`).join(''));
    $('sheetBody').querySelectorAll('[data-level]').forEach(b => b.addEventListener('click', () => {
      closeSheet();
      const lv = b.dataset.level;
      if (S && S.mode === 'play' && !S.done && stack[stack.length - 1] === 'game') { stats[S.level].streak = 0; saveStats(); newGame(lv); renderAll(); return; }
      newGame(lv);
    }));
  }
  $('rulesBtn').addEventListener('click', () => openLesson('rules'));

  // ---------- game screen ----------
  function openGameScreen() {
    if (stack[stack.length - 1] !== 'game') go('game'); else show('game');
    S.paused = false; S.sel = S.sel >= 0 ? S.sel : -1; S.hl = null;
    board.classList.remove('win');
    $('hintCard').classList.add('hidden');
    layoutForMode();
    renderAll();
  }
  function leaveGame() {
    if (S && S.mode === 'play') saveGame();
    S && (S.paused = false);
  }
  function layoutForMode() {
    const lesson = S.mode === 'lesson';
    const practising = lesson && S.lesson.phase === 'practice';
    $('status').classList.toggle('hidden', lesson);
    $('lessonCard').classList.toggle('hidden', !lesson || practising);
    $('tools').classList.toggle('hidden', lesson && !practising);
    $('numpad').classList.toggle('hidden', lesson && !practising);
    $('gameTitle').textContent = lesson ? S.lesson.def.name : LEVEL_NAME[S.level];
    $('gameExtra').style.visibility = 'visible';
  }

  // board cells
  const board = $('board');
  const cells = [];
  for (let i = 0; i < 81; i++) {
    const c = document.createElement('div');
    c.className = 'cell r' + SE.ROW[i] + ' c' + SE.COL[i];
    c.innerHTML = '<span class="v"></span><div class="nt">' + '<span></span>'.repeat(9) + '</div>';
    c.dataset.i = i;
    board.appendChild(c);
    cells.push({ el: c, v: c.firstChild, nt: Array.from(c.lastChild.children) });
  }
  // drawing layer over the board: links, arrows and role labels for walkthroughs
  const SVGNS = 'http://www.w3.org/2000/svg';
  const overlay = document.createElementNS(SVGNS, 'svg');
  overlay.setAttribute('viewBox', '0 0 9 9'); overlay.setAttribute('class', 'overlay');
  board.appendChild(overlay);
  const OL_DEFS = '<defs>' + ['arrow', 'x'].map(k => `<marker id="mk-${k}" viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth=".3" markerHeight=".3" orient="auto-start-reverse">` +
    `<path d="M0 0L10 5L0 10z" class="mk-${k}"/></marker>`).join('') + '</defs>';
  function olPoint(i, d) {
    const r = SE.ROW[i], c = SE.COL[i];
    return d ? [c + ((d - 1) % 3 + .5) / 3, r + (Math.floor((d - 1) / 3) + .5) / 3] : [c + .5, r + .5];
  }
  function drawOverlay(hl) {
    if (!hl || (!(hl.lines && hl.lines.length) && !(hl.labels && hl.labels.length))) { overlay.innerHTML = ''; return; }
    let s = OL_DEFS;
    for (const l of hl.lines || []) {
      let [x1, y1] = olPoint(l.a, l.da), [x2, y2] = olPoint(l.b, l.db);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
      const s1 = l.da ? .16 : .3, s2 = l.db ? .18 : .32;          // stop short of the digit / cell centre
      if (len > s1 + s2 + .05) { x1 += dx / len * s1; y1 += dy / len * s1; x2 -= dx / len * s2; y2 -= dy / len * s2; }
      const end = l.t === 'arrow' ? ' marker-end="url(#mk-arrow)"' : '';
      s += `<line x1="${x1.toFixed(3)}" y1="${y1.toFixed(3)}" x2="${x2.toFixed(3)}" y2="${y2.toFixed(3)}" class="ol-${l.t}"${end}/>`;
    }
    for (const [i, text] of hl.labels || []) {
      // sit on the cell's bottom edge, or its top edge in the last row / when a highlighted note (7–9) is at the bottom
      const ds = (hl.marks || []).filter(m => m[0] === i).map(m => m[1]);
      const top = SE.ROW[i] === 8 || (ds.some(d => d >= 7) && !ds.some(d => d <= 3));
      const x = SE.COL[i] + .5, y = SE.ROW[i] + (top ? .09 : .97), w = Math.max(.42, text.length * .118 + .14);
      s += `<g class="ol-label"><rect x="${(x - w / 2).toFixed(3)}" y="${(y - .14).toFixed(3)}" width="${w.toFixed(3)}" height=".25" rx=".08"/>` +
        `<text x="${x}" y="${(y + .065).toFixed(3)}">${text}</text></g>`;
    }
    overlay.innerHTML = s;
  }
  board.addEventListener('pointerdown', e => {
    const c = e.target.closest('.cell'); if (!c || !S || S.paused) return;
    S.sel = +c.dataset.i; renderBoard();
  });

  // numpad
  const nums = [];
  for (let d = 1; d <= 9; d++) {
    const b = document.createElement('button');
    b.className = 'num'; b.innerHTML = `<b>${d}</b><small></small>`;
    b.addEventListener('click', () => input(d));
    $('numpad').appendChild(b); nums.push(b);
  }

  function snapshot() {
    S.undo.push({ vals: S.vals.slice(), notes: S.notes.slice(), sel: S.sel });
    if (S.undo.length > 300) S.undo.shift();
  }

  function input(d) {
    if (!S || S.done || S.paused || S.auto) return;
    const i = S.sel;
    if (i < 0) { toast('Select a cell first'); return; }
    if (S.givens[i]) return;
    clearHint();
    if (S.notesMode) {
      if (S.vals[i]) return;
      // adding a note the row, column or box already has: refuse, and make that digit glow red
      if (!(S.notes[i] & bit(d))) {
        const blockers = SE.PEERS[i].filter(p => S.vals[p] === d);
        if (blockers.length) { clash(blockers); buzz(60); return; }
      }
      snapshot();
      S.notes[i] ^= bit(d);
      afterMove(); return;
    }
    if (S.vals[i] === d) return;
    if (S.vals[i] && S.vals[i] === S.sol[i] && set.autoCheck) return; // a correct digit stays
    snapshot();
    S.vals[i] = d; S.notes[i] = 0;
    const right = d === S.sol[i];
    if (set.autoRemove && (right || !set.autoCheck)) for (const p of SE.PEERS[i]) S.notes[p] &= ~bit(d);
    cells[i].el.classList.remove('pop'); void cells[i].el.offsetWidth; cells[i].el.classList.add('pop');
    if (!right && set.autoCheck) {
      buzz(120);
      if (S.mode === 'play') {
        S.mistakes++;
        if (set.limit && S.mistakes >= 3) { afterMove(); return gameOver(); }
      } else toast('Not quite — that digit is wrong here.');
    } else buzz(12);
    afterMove();
    checkDone();
  }

  function afterMove() { renderAll(); saveGame(); }

  // red glow (3 pulses, then back to normal) on the cells that block a note
  function clash(list) {
    for (const p of list) {
      const el = cells[p].el;
      el.classList.remove('clash'); void el.offsetWidth; el.classList.add('clash');
      clearTimeout(el._clash); el._clash = setTimeout(() => el.classList.remove('clash'), 1600);
    }
  }

  // ---------- auto complete ----------
  // shown beside the board once 60% of the cells you had to fill are correct
  const AUTO_AT = 0.6;
  function progress() {
    let need = 0, ok = 0;
    for (let i = 0; i < 81; i++) if (!S.givens[i]) { need++; if (S.vals[i] === S.sol[i]) ok++; }
    return need ? ok / need : 1;
  }
  function renderAuto() {
    const btn = $('autoBtn');
    const show = S && S.mode === 'play' && !S.done && !S.auto && !S.paused &&
      $('hintCard').classList.contains('hidden') && progress() >= AUTO_AT;
    if (show) $('autoPct').textContent = Math.floor(progress() * 100) + '% done';
    btn.classList.toggle('hidden', !show);
  }
  $('autoBtn').addEventListener('click', () => {
    if (!S || S.mode !== 'play' || S.done || S.auto) return;
    const G = S;
    const todo = [];
    for (let i = 0; i < 81; i++) if (G.vals[i] !== G.sol[i]) todo.push(i);
    if (!todo.length) return;
    clearHint(); snapshot();
    G.auto = true; G.sel = -1; renderAll();
    let k = 0;
    const step = () => {
      if (S !== G) { G.auto = false; return; }       // left the game mid-way: keep what's filled
      const i = todo[k++], d = G.sol[i];
      G.vals[i] = d; G.notes[i] = 0;
      for (const p of SE.PEERS[i]) G.notes[p] &= ~bit(d);
      cells[i].el.classList.remove('pop'); void cells[i].el.offsetWidth; cells[i].el.classList.add('pop');
      renderBoard();
      if (k < todo.length) return setTimeout(step, Math.max(25, Math.min(70, 1800 / todo.length)));
      G.auto = false; afterMove(); checkDone();
    };
    step();
  });

  $('eraseBtn').addEventListener('click', () => {
    if (!S || S.done || S.paused || S.auto) return;
    const i = S.sel; if (i < 0 || S.givens[i]) return;
    if (S.vals[i] && S.vals[i] === S.sol[i] && set.autoCheck) { toast('That digit is correct'); return; }
    if (!S.vals[i] && !S.notes[i]) return;
    clearHint(); snapshot(); S.vals[i] = 0; S.notes[i] = 0; afterMove();
  });
  $('undoBtn').addEventListener('click', () => {
    if (!S || S.done || S.paused || S.auto || !S.undo.length) return;
    clearHint();
    const u = S.undo.pop(); S.vals = u.vals; S.notes = u.notes; S.sel = u.sel; afterMove();
  });
  $('notesBtn').addEventListener('click', () => { if (!S) return; S.notesMode = !S.notesMode; renderTools(); saveGame(); });
  $('pencilBtn').addEventListener('click', () => {
    if (!S || S.done || S.paused || S.auto) return;
    clearHint(); snapshot(); fastPencil(); afterMove();
    toast('All candidates filled in');
  });
  function fastPencil() {
    const c = SE.basicCands(S.vals);
    for (let i = 0; i < 81; i++) S.notes[i] = S.vals[i] ? 0 : c[i];
  }

  // pause & timer
  $('pauseBtn').addEventListener('click', () => { if (S && !S.done) { S.paused = true; renderAll(); } });
  $('resumeBtn').addEventListener('click', () => { if (S) { S.paused = false; renderAll(); } });
  let last = performance.now();
  function timerTick() { last = performance.now(); }
  setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000; last = now;
    if (!S || S.mode !== 'play' || S.done || S.paused || document.hidden) return;
    if (stack[stack.length - 1] !== 'game' || !$('dialog').classList.contains('hidden')) return;
    S.time += dt;
    $('timer').textContent = set.timer ? fmtTime(S.time) : '';
    if (Math.floor(S.time) % 5 === 0) saveGame();
  }, 1000);
  document.addEventListener('visibilitychange', () => {
    timerTick();
    if (document.hidden && S && S.mode === 'play' && !S.done && stack[stack.length - 1] === 'game') { S.paused = true; saveGame(); renderAll(); }
  });

  $('gameBack').addEventListener('click', back);
  $('awakeBtn').addEventListener('click', toggleAwake);
  renderAwake();
  $('gameExtra').addEventListener('click', () => {
    if (S.mode === 'lesson') {
      const L = S.lesson;
      const opts = [];
      if (L.def.type === 'tech') opts.push(['next', 'Another example', `Example ${L.ex + 1} of ${SD.lessons[L.def.id].length}`]);
      opts.push(['restart', 'Restart lesson', '']);
      opts.push(['play', 'Play a new game', '']);
      openSheet('<h3>' + L.def.name + '</h3>' + opts.map(o => `<button class="opt" data-o="${o[0]}">${o[1]}<span>${o[2]}</span></button>`).join(''));
      $('sheetBody').querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => {
        closeSheet();
        if (b.dataset.o === 'next') openLesson(L.def.id, (L.ex + 1) % SD.lessons[L.def.id].length, true);
        if (b.dataset.o === 'restart') openLesson(L.def.id, L.ex, true);
        if (b.dataset.o === 'play') chooseLevel();
      }));
      return;
    }
    openSheet('<h3>Game</h3>' +
      '<button class="opt" data-o="new">New game<span>Choose difficulty</span></button>' +
      '<button class="opt" data-o="restart">Restart this puzzle<span>Clears your digits and notes</span></button>' +
      `<button class="opt" data-o="awake">Keep screen on<span>${set.awake ? 'On' : 'Off'}</span></button>` +
      '<button class="opt" data-o="learn">Learn techniques<span></span></button>' +
      '<button class="opt" data-o="settings">Settings<span></span></button>');
    $('sheetBody').querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => {
      closeSheet();
      const o = b.dataset.o;
      if (o === 'new') chooseLevel();
      if (o === 'restart') {
        openDialog('<h2>Restart?</h2><p>Your digits and notes on this puzzle will be cleared. The timer keeps running.</p>', [
          { label: 'Restart', primary: true, action: () => { snapshot(); S.vals = S.vals.map((v, i) => S.givens[i] ? v : 0); S.notes.fill(0); S.done = false; afterMove(); } },
          { label: 'Cancel', cancel: true }]);
      }
      if (o === 'awake') toggleAwake();
      if (o === 'learn') go('learn');
      if (o === 'settings') go('settings');
    }));
  });

  // ---------- win & lose ----------
  function checkDone() {
    if (!S.vals.every((v, i) => v === S.sol[i])) return;
    S.done = true; S.sel = -1;
    board.classList.remove('win'); void board.offsetWidth; board.classList.add('win');
    buzz(40);
    if (S.mode === 'lesson') {
      learned[S.lesson.def.id] = true; store.set('learned', learned);
      setTimeout(() => openDialog('<h2>Puzzle solved!</h2><p>Great practice. You finished this example.</p>', [
        { label: 'Another example', primary: true, action: () => openLesson(S.lesson.def.id, (S.lesson.ex + 1) % SD.lessons[S.lesson.def.id].length, true) },
        { label: 'Back to lessons', action: () => back() }]), 700);
      renderAll(); return;
    }
    const st = stats[S.level];
    st.won++; st.total += Math.floor(S.time); st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
    if (!S.mistakes) st.noMistake++;
    const isBest = !st.best || S.time < st.best;
    if (isBest) st.best = Math.floor(S.time);
    saveStats(); store.del('game'); renderAll();
    setTimeout(() => openDialog(
      `<h2>Excellent!</h2><p>${LEVEL_NAME[S.level]} solved${S.mistakes ? '' : ' with no mistakes'}</p>` +
      `<div class="big">${fmtTime(S.time)}</div><p>${isBest ? 'New best time!' : 'Best: ' + fmtTime(st.best)}</p>`, [
        { label: 'New game', primary: true, action: chooseLevel },
        { label: 'Home', action: () => { stack.length = 1; show('home'); } }]), 700);
  }
  function gameOver() {
    stats[S.level].streak = 0; saveStats();
    openDialog('<h2>Game over</h2><p>You made 3 mistakes. Keep going with a second chance, or start a new game.</p>', [
      { label: 'Second chance', primary: true, action: () => { S.mistakes = 2; afterMove(); } },
      { label: 'New game', action: () => { store.del('game'); chooseLevel(); } }]);
  }

  // ---------- hints ----------
  function workingCands() {
    // the candidates a person would have: their notes (when they still hold the answer), else the plain ones
    const basic = SE.basicCands(S.vals), c = new Uint16Array(81);
    for (let i = 0; i < 81; i++) {
      if (S.vals[i]) continue;
      const n = S.notes[i];
      c[i] = n && (n & bit(S.sol[i])) ? n & basic[i] : basic[i];
    }
    return c;
  }
  function clearHint() { if (S && S.hl && !(S.mode === 'lesson' && S.lesson.phase !== 'practice')) { S.hl = null; $('hintCard').classList.add('hidden'); } }

  $('hintBtn').addEventListener('click', () => {
    if (!S || S.done || S.paused || S.auto) return;
    // 1. wrong digits first
    const wrong = [];
    for (let i = 0; i < 81; i++) if (S.vals[i] && S.vals[i] !== S.sol[i]) wrong.push(i);
    S.walk = null;
    if (wrong.length) {
      S.hl = { cells: wrong, units: [] };
      showHint(`<div class="kicker">Mistake</div><h3>${wrong.length > 1 ? 'Some digits are wrong' : 'This digit is wrong'}</h3>` +
        `<p>${wrong.map(SE.cellName).join(', ')} ${wrong.length > 1 ? "don't" : "doesn't"} match the solution. Erase ${wrong.length > 1 ? 'them' : 'it'} first — later steps rely on correct digits.</p>`,
      [{ label: 'Erase', primary: true, action: () => { snapshot(); wrong.forEach(i => { S.vals[i] = 0; }); closeHint(); afterMove(); } }, { label: 'Close', action: closeHint }]);
      return;
    }
    // 2. wrong notes (the answer was removed)
    const badNotes = [];
    for (let i = 0; i < 81; i++) if (!S.vals[i] && S.notes[i] && !(S.notes[i] & bit(S.sol[i]))) badNotes.push(i);
    const c = workingCands();
    const step = SE.nextStep(S.vals, c);
    if (!step) {
      // fallback: reveal the cell with the fewest candidates
      let best = -1; for (let i = 0; i < 81; i++) if (!S.vals[i] && (best < 0 || SE.POP[c[i]] < SE.POP[c[best]])) best = i;
      S.hl = { cells: [best], place: [[best, S.sol[best]]] };
      showHint(`<div class="kicker">Reveal</div><h3>${SE.cellName(best)} is ${S.sol[best]}</h3><p>The next step here needs a technique beyond this app's list (or a long chain). This cell is revealed so you can keep going.</p>`,
        [{ label: 'Place it', primary: true, action: () => applyStep({ place: [[best, S.sol[best]]], elim: [] }) }, { label: 'Close', action: closeHint }]);
      return;
    }
    const needsNotes = step.elim.length && step.elim.concat(step.marks.map(m => [m[0], m[1]])).some(([i]) => !S.notes[i]);
    const w = self.SW ? self.SW(step, S.vals, c) : { roles: [], frames: [step] };
    S.walk = { step, w, k: 0, c, badNotes, needsNotes };
    renderHintWalk();
  });

  // the hint, one step at a time: each step lights up only what it talks about and draws on the board
  function renderHintWalk() {
    const W = S.walk; if (!W) return;
    const { step, w, c, badNotes, needsNotes } = W, n = w.frames.length, k = W.k, f = w.frames[k], last = k === n - 1;
    S.hl = Object.assign({}, f);
    let html = `<div class="kicker">${['Easy', 'Medium', 'Hard', 'Expert'][step.level]} technique · Step ${k + 1} of ${n}</div><h3>${step.name}</h3><p>${f.say}</p>`;
    if (k === 0 && badNotes.length) html += `<p><b>Note:</b> your notes in ${badNotes.slice(0, 4).map(SE.cellName).join(', ')}${badNotes.length > 4 ? '…' : ''} are missing the right digit — Fast Pencil rebuilds them.</p>`;
    if (k === 0 && needsNotes) html += '<p><b>Tip:</b> this step works on candidates. Tap <b>Fast Pencil</b> so you can see them.</p>';
    if (last) html += whyIgnore(step, c) + legendFor(step) +
      `<details class="full"><summary>Full explanation</summary><p>${step.text}</p></details>`;
    const btns = [];
    if (k > 0) btns.push({ label: 'Back', action: () => { W.k--; renderHintWalk(); } });
    if (!last) btns.push({ label: 'Next', primary: true, action: () => { W.k++; renderHintWalk(); } });
    else btns.push({ label: step.place.length ? 'Place it' : 'Apply', primary: true, action: () => applyStep(step) });
    if (needsNotes) btns.push({ label: 'Fast Pencil', action: () => { snapshot(); fastPencil(); afterMove(); $('hintBtn').click(); } });
    const L = SE.TECH[step.id] && self.LESSONS.find(l => l.id === step.id);
    if (L && S.mode === 'play') btns.push({ label: 'Learn this', action: () => { closeHint(); openLesson(step.id); } });
    btns.push({ label: 'Close', action: closeHint });
    showHint(html, btns, rolesHtml(w) + frameDots(n, k));
  }

  // ---------- tappable cell names: R6C6, row 3, columns 2 and 7, box 5 ----------
  const REF = /\b(rows|columns|boxes) ([1-9](?:, [1-9])*(?: and [1-9])?)|\bR([1-9])C([1-9])\b|\b(row|column|box) ([1-9])\b/gi;
  function refCells(kind, nums) {
    const base = { row: 0, rows: 0, column: 9, columns: 9, box: 18, boxes: 18 }[kind.toLowerCase()];
    return [].concat(...nums.map(n => SE.UNITS[base + n - 1]));
  }
  function linkRefs(html) {
    return html.split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part : part.replace(REF, (m, pk, pn, r, c, sk, sn) => {
      const cs = pk ? refCells(pk, pn.match(/[1-9]/g).map(Number)) : r ? [(r - 1) * 9 + (c - 1)] : refCells(sk, [+sn]);
      return `<a class="ref" data-c="${cs.join(',')}">${m}</a>`;
    })).join('');
  }
  // tap a name → those cells glow 3 times
  function ping(list) {
    for (const p of list) {
      const el = cells[p].el;
      el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping');
      clearTimeout(el._ping); el._ping = setTimeout(() => el.classList.remove('ping'), 1700);
    }
  }
  ['hintCard', 'lessonCard'].forEach(id => $(id).addEventListener('click', e => {
    const a = e.target.closest('.ref, .role'); if (!a) return;
    ping(a.dataset.c.split(',').map(Number)); buzz(8);
  }));

  // ---------- "why can I ignore the other digits?" ----------
  const ONE_DIGIT = ['pointing', 'claiming', 'xWing', 'swordfish', 'jellyfish', 'skyscraper', 'twoStringKite', 'simpleColoring'];
  const HIDDEN = ['hiddenSingle', 'hiddenPair', 'hiddenTriple', 'hiddenQuad'];
  function whyIgnore(step, cands) {
    if (!cands || !step.marks || !step.marks.length) return '';
    const D = SE.DIG, name = SE.cellName, list = ds => ds.join(', ').replace(/, (\d)$/, ' and $1');
    const markBits = new Map(), elimBits = new Map();
    for (const [i, d] of step.marks) markBits.set(i, (markBits.get(i) || 0) | bit(d));
    for (const [i, d] of step.elim) elimBits.set(i, (elimBits.get(i) || 0) | bit(d));
    const pat = [...markBits.keys()];
    const extras = pat.map(i => [i, cands[i] & ~markBits.get(i) & ~(elimBits.get(i) || 0)]).filter(x => x[1] && !S.vals[x[0]]);
    const show = xs => xs.slice(0, 3).map(([i, m]) => `${name(i)} (also ${list(D[m])})`).join(', ') + (xs.length > 3 ? ' …' : '');
    const unit = step.units && step.units.length ? SE.unitName(step.units[0]) : 'this unit';
    const d = step.marks[0][1];
    let why = '';
    if (ONE_DIGIT.includes(step.id) && extras.length) {
      why = `${show(extras)} ${extras.length > 1 ? 'have' : 'has'} other notes too. <b>Ignore them.</b> This technique follows only digit ${d} and asks one question: ` +
        `<i>where can ${d} go?</i> The other digits don't change that answer, so leave them as they are.`;
    } else if (step.id === 'wWing' && extras.length) {
      const lk = (step.marks.find(m => m[2] === 'b') || [0, d])[1];
      why = `${show(extras)} ${extras.length > 1 ? 'have' : 'has'} other notes too. <b>Ignore them.</b> The bridge only needs digit ${lk} to have exactly two places in its unit — the other digits in those cells don't matter.`;
    } else if (HIDDEN.includes(step.id)) {
      const ds = D[step.marks.reduce((m, x) => m | bit(x[1]), 0)];
      const inPat = step.id === 'hiddenSingle'
        ? pat.map(i => [i, cands[i] & ~markBits.get(i)]).filter(x => x[1])
        : pat.map(i => [i, elimBits.get(i) || 0]).filter(x => x[1]);
      if (inPat.length) why = `${show(inPat)} ${inPat.length > 1 ? 'have' : 'has'} other notes. That is why this is called <i>hidden</i> — the other notes hide it. ` +
        `But ${list(ds)} ${ds.length > 1 ? 'have' : 'has'} no other place in ${unit}, so ${pat.length > 1 ? 'these cells are taken by them' : `${name(pat[0])} must be ${ds[0]}`}. ` +
        (step.id === 'hiddenSingle' ? 'The other notes simply lose.' : 'The other notes can\'t be right, so they are removed.');
    } else if (step.id === 'uniqueRect' && step.elim.length) {
      const t = step.elim[0][0], keep = cands[t] & ~(elimBits.get(t) || 0);
      if (keep) why = `The fourth corner ${name(t)} also has ${list(D[keep])}. That's the key: those extra digits stop the rectangle from having two answers. ` +
        `One of them must be right, so ${list(D[elimBits.get(t)])} ${D[elimBits.get(t)].length > 1 ? 'are' : 'is'} removed and ${list(D[keep])} stay.`;
    }
    // cells we remove from: only the red digits go
    const targets = [...elimBits.keys()].filter(i => !markBits.has(i) && step.id !== 'uniqueRect' && (cands[i] & ~elimBits.get(i)));
    const tline = targets.length ? `<p class="why-sub">Only the red digits are removed. Other notes in ${targets.slice(0, 3).map(name).join(', ')}${targets.length > 3 ? ' …' : ''} stay — this step says nothing about them.</p>` : '';
    return why || tline ? `<div class="why">${why ? `<b class="why-t">Why ignore the other digits?</b><p>${why}</p>` : ''}${tline}</div>` : '';
  }

  function legendFor(step) {
    const parts = [];
    if (step.marks && step.marks.some(m => m[2] === 'a')) parts.push('<span><i style="background:var(--ma-bg);border:1px solid var(--ma)"></i>pattern</span>');
    if (step.marks && step.marks.some(m => m[2] === 'b')) parts.push('<span><i style="background:var(--mb-bg);border:1px solid var(--mb)"></i>linked</span>');
    if (step.elim && step.elim.length) parts.push('<span><i style="background:var(--me-bg);border:1px solid var(--me)"></i>remove</span>');
    if (step.place && step.place.length) parts.push('<span><i style="border:2px solid var(--ma)"></i>answer</span>');
    return parts.length ? '<div class="legend">' + parts.join('') + '</div>' : '';
  }

  function showHint(html, buttons, after = '') {
    const card = $('hintCard');
    card.innerHTML = linkRefs(html) + after + '<div class="row">' + buttons.map((b, i) => `<button class="cbtn ${b.primary ? 'primary' : ''}" data-i="${i}">${b.label}</button>`).join('') + '</div>';
    card.querySelectorAll('[data-i]').forEach(el => el.addEventListener('click', () => buttons[+el.dataset.i].action()));
    card.classList.remove('hidden');
    $('numpad').classList.add('hidden');
    $('autoBtn').classList.add('hidden');
    card.scrollTop = 0;
    renderBoard();
  }
  function closeHint() {
    S.hl = null; S.walk = null; $('hintCard').classList.add('hidden');
    $('numpad').classList.toggle('hidden', S.mode === 'lesson' && S.lesson.phase !== 'practice');
    renderBoard();
  }
  function applyStep(step) {
    snapshot();
    const c = workingCands();
    for (const [i, d] of step.place) {
      S.vals[i] = d; S.notes[i] = 0;
      if (set.autoRemove) for (const p of SE.PEERS[i]) S.notes[p] &= ~bit(d);
    }
    for (const [i, d] of step.elim) {
      if (!S.notes[i]) S.notes[i] = c[i];
      S.notes[i] &= ~bit(d);
    }
    if (step.place.length) S.sel = step.place[0][0];
    closeHint(); afterMove(); checkDone();
  }

  // ---------- rendering ----------
  function renderAll() { renderBoard(); renderTools(); renderStatus(); }

  function renderStatus() {
    if (!S || S.mode !== 'play') return;
    $('mistakes').textContent = set.autoCheck ? S.mistakes + (set.limit ? '/3' : '') : '–';
    $('levelName').textContent = LEVEL_NAME[S.level];
    $('timer').textContent = set.timer ? fmtTime(S.time) : '';
    $('pausedCover').classList.toggle('hidden', !S.paused);
  }

  function renderTools() {
    $('notesBtn').classList.toggle('on', S.notesMode);
    $('notesBadge').textContent = S.notesMode ? 'ON' : 'OFF';
    $('numpad').classList.toggle('notes', S.notesMode);
    const count = new Array(10).fill(0);
    for (let i = 0; i < 81; i++) if (S.vals[i] && (S.vals[i] === S.sol[i] || !set.autoCheck)) count[S.vals[i]]++;
    nums.forEach((b, k) => {
      const left = 9 - count[k + 1];
      b.classList.toggle('done', left <= 0 && !S.notesMode);
      b.lastChild.textContent = left > 0 ? left : '';
    });
  }

  function renderBoard() {
    if (!S) return;
    renderAuto();
    const sel = S.sel, sv = sel >= 0 ? S.vals[sel] : 0;
    const hl = S.hl;
    const hu = new Set(), hc = new Set(), hs = new Set(), hp = new Map(), mark = new Map();
    if (hl) {
      (hl.units || []).forEach(u => SE.UNITS[u].forEach(i => hu.add(i)));
      (hl.cells || []).forEach(i => hc.add(i));
      (hl.src || []).forEach(i => hs.add(i));
      (hl.place || []).forEach(([i, d]) => hp.set(i, d));
      (hl.marks || []).forEach(([i, d, t]) => mark.set(i * 10 + d, t === 'a' ? 'ma' : 'mb'));
      (hl.elim || []).forEach(([i, d]) => mark.set(i * 10 + d, 'me'));
    }
    // duplicates (same digit twice in a unit)
    const dup = new Set();
    if (set.hlDup) for (let i = 0; i < 81; i++) if (S.vals[i] && !S.givens[i]) for (const p of SE.PEERS[i]) if (S.vals[p] === S.vals[i]) dup.add(i);
    const plain = !hl;
    for (let i = 0; i < 81; i++) {
      const c = cells[i], v = S.vals[i];
      const cl = c.el.classList;
      cl.toggle('given', !!S.givens[i]);
      cl.toggle('wrong', !!v && !S.givens[i] && set.autoCheck && v !== S.sol[i]);
      cl.toggle('dup', dup.has(i));
      cl.toggle('sel', i === sel);
      cl.toggle('area', plain && set.hlArea && sel >= 0 && i !== sel && SE.sees(i, sel));
      cl.toggle('same', plain && set.hlSame && !!sv && i !== sel && v === sv);
      cl.toggle('hu', hu.has(i) && !hc.has(i));
      cl.toggle('hc', hc.has(i) && !hp.has(i));
      cl.toggle('hs', hs.has(i));
      cl.toggle('hp', hp.has(i));
      if (v) {
        c.v.textContent = v; c.v.className = 'v';
      } else if (hp.has(i)) {
        c.v.textContent = hp.get(i); c.v.className = 'v ghost';
      } else { c.v.textContent = ''; c.v.className = 'v'; }
      const n = v ? 0 : S.notes[i];
      const showNotes = !v && !hp.has(i);
      for (let d = 1; d <= 9; d++) {
        const sp = c.nt[d - 1];
        const on = showNotes && (n & bit(d));
        sp.textContent = on ? d : '';
        const m = on ? mark.get(i * 10 + d) : null;
        sp.className = m || (on && plain && set.hlSame && sv === d ? 'ns' : '');
      }
    }
    if (S.mode === 'play') $('pausedCover').classList.toggle('hidden', !S.paused);
    else $('pausedCover').classList.add('hidden');
    drawOverlay(S.paused ? null : hl);
  }

  // role buttons (Base, Roofs, Pivot…): tap to make those cells glow
  function rolesHtml(w) {
    if (!w || !w.roles.length) return '';
    return '<div class="roles">' + w.roles.map(([n, cs]) =>
      `<button class="role" data-c="${cs.join(',')}"><b>${n}</b>${cs.length <= 4 ? '<span>' + cs.map(SE.cellName).join(' · ') + '</span>' : ''}</button>`).join('') + '</div>';
  }
  function frameDots(n, k) { return n > 1 ? '<div class="dots">' + Array.from({ length: n }, (_, j) => `<i class="${j === k ? 'on' : ''}"></i>`).join('') + '</div>' : ''; }

  // ---------- lessons ----------
  const decodeC = s => { const c = new Uint16Array(81); for (let i = 0; i < 81; i++) c[i] = parseInt(s.substr(i * 2, 2), 36); return c; };

  function openLesson(id, ex = 0, replace = false) {
    const def = self.LESSONS.find(l => l.id === id);
    if (!def) return;
    const prev = S;
    const fromGame = stack[stack.length - 1] === 'game' && prev && prev.mode === 'play' && !replace;
    if (fromGame) saveGame();
    S = blank(); S.mode = 'lesson';
    board.classList.remove('win');
    S.returnTo = fromGame ? prev : (prev && prev.mode === 'lesson' ? prev.returnTo : null);
    S.lesson = { def, ex, phase: 'intro', page: 0, step: null, cands: null };
    if (def.type === 'concept') {
      const g = SE.fromStr(SD.bank.easy[0]);
      S.vals = g; S.givens = g.map(v => v > 0); S.sol = SE.solve(g, 1).solution;
      S.lesson.phase = 'page';
    } else {
      const e = SD.lessons[id][ex];
      const g = SE.fromStr(e.p);
      S.vals = g; S.givens = g.map(v => v > 0); S.sol = SE.solve(g, 1).solution;
      S.lesson.cands = e.c ? decodeC(e.c) : SE.basicCands(g);
      S.lesson.step = SE.TECH[id].find(g, S.lesson.cands);
      S.lesson.step.name = SE.TECH[id].name;
      S.lesson.w = self.SW ? self.SW(S.lesson.step, g, S.lesson.cands) : { roles: [], frames: [S.lesson.step] };
      S.lesson.k = 0;
    }
    if (fromGame || stack[stack.length - 1] !== 'game') go('game'); else show('game');
    $('hintCard').classList.add('hidden');
    layoutForMode();
    renderLesson();
    renderAll();
  }

  function renderLesson() {
    const L = S.lesson, def = L.def, card = $('lessonCard');
    let html = '', btns = [], after = '';
    if (def.type === 'concept') {
      const p = def.pages[L.page];
      S.hl = { units: (p.hl && p.hl.units) || [], cells: (p.hl && p.hl.cells) || [] };
      html = `<div class="kicker">${def.name} · ${L.page + 1}/${def.pages.length}</div><h3>${p.t}</h3><p>${p.x}</p>`;
      if (p.pencilButton) btns.push({ label: 'Fast Pencil', action: () => { fastPencil(); renderBoard(); toast('All candidates filled in'); } });
      if (L.page > 0) btns.push({ label: 'Back', action: () => { L.page--; renderLesson(); } });
      if (L.page < def.pages.length - 1) btns.push({ label: 'Next', primary: true, action: () => { L.page++; renderLesson(); } });
      else btns.push({ label: 'Done', primary: true, action: () => { learned[def.id] = true; store.set('learned', learned); back(); } });
      html += '<div class="dots">' + def.pages.map((_, k) => `<i class="${k === L.page ? 'on' : ''}"></i>`).join('') + '</div>';
    } else {
      const st = L.step;
      const exN = SD.lessons[def.id].length;
      const kick = `<div class="kicker">${def.group} · ${def.tag} · Example ${L.ex + 1}/${exN}</div>`;
      const tryIt = { label: 'Try it on this grid', primary: true, action: () => { L.phase = def.noPencil ? 'find' : 'pencil'; renderLesson(); } };
      if (L.phase === 'intro') {
        S.hl = null;
        html = kick + `<h3>${def.name}</h3>` +
          (def.easy ? `<h4>In simple words</h4><div class="easy"><p>${def.easy}</p></div>` : `<h4>What it is</h4><p>${def.what}</p>`) +
          trickHtml(def) +
          '<h4>Do it in steps</h4><ol>' + def.how.map(h => `<li>${h}</li>`).join('') + '</ol>' +
          `<p style="color:var(--muted);font-size:13.5px">${exN} examples to practise. Want the full explanation? Tap <b>Learn in depth</b>.</p>`;
        btns.push({ label: 'Learn in depth', action: () => { L.phase = 'deep'; L.page = 0; renderLesson(); } });
        btns.push(tryIt);
      } else if (L.phase === 'deep') {
        S.hl = null;
        const pages = deepPages(def);
        const p = pages[L.page];
        html = `<div class="kicker">${def.name} · In depth · ${L.page + 1}/${pages.length}</div><h3>${p.t}</h3>${p.x}` +
          '<div class="dots">' + pages.map((_, k) => `<i class="${k === L.page ? 'on' : ''}"></i>`).join('') + '</div>';
        btns.push({ label: 'Back', action: () => { if (L.page > 0) L.page--; else L.phase = 'intro'; renderLesson(); } });
        if (L.page < pages.length - 1) btns.push({ label: 'Next', primary: true, action: () => { L.page++; renderLesson(); } });
        else btns.push(tryIt);
      } else if (L.phase === 'pencil') {
        S.hl = null;
        html = kick + '<h3>Step 1 · Fill in the candidates</h3><p>This technique works on candidates (pencil marks). Tap <b>Fast Pencil</b>: it writes every digit that can still go into each empty cell.</p>' +
          (L.cands && hasExtra() ? '<p>In this example a few candidates were already removed by earlier, simpler steps, so the notes are exactly what you would have at this point.</p>' : '');
        btns.push({ label: 'Fast Pencil', primary: true, action: () => {
          for (let i = 0; i < 81; i++) S.notes[i] = S.vals[i] ? 0 : L.cands[i];
          L.phase = 'find'; renderLesson(); renderBoard();
        } });
      } else if (L.phase === 'find') {
        S.hl = { units: st.units };
        html = kick + `<h3>Step ${def.noPencil ? 1 : 2} · Find the ${def.name}</h3><p>${findTip(def, st)}</p>` + trickHtml(def) +
          '<p>Take a moment to look, then tap <b>Show me</b>.</p>';
        btns.push({ label: 'Show me', primary: true, action: () => { L.phase = 'show'; L.k = 0; renderLesson(); } });
      } else if (L.phase === 'show') {
        const w = L.w, n = w.frames.length, f = w.frames[L.k], last = L.k === n - 1;
        S.hl = Object.assign({}, f);
        html = kick + `<h3>${st.short}</h3><h4>Step ${L.k + 1} of ${n}</h4><p>${f.say}</p>` +
          (last ? whyIgnore(st, L.cands) + legendFor(st) + `<details class="full"><summary>Full explanation</summary><p>${st.text}</p></details>` : '');
        after = rolesHtml(w) + frameDots(n, L.k);
        btns.push({ label: 'Back', action: () => { if (L.k > 0) L.k--; else L.phase = 'find'; renderLesson(); } });
        if (!last) btns.push({ label: 'Next', primary: true, action: () => { L.k++; renderLesson(); } });
        else btns.push({ label: st.place.length ? 'Place it' : 'Remove candidates', primary: true, action: () => {
          for (const [i, d] of st.place) { S.vals[i] = d; S.notes[i] = 0; for (const p of SE.PEERS[i]) S.notes[p] &= ~bit(d); }
          for (const [i, d] of st.elim) S.notes[i] &= ~bit(d);
          L.phase = 'done'; learned[def.id] = true; store.set('learned', learned);
          renderLesson(); renderAll();
        } });
      } else if (L.phase === 'done') {
        S.hl = { cells: st.place.map(p => p[0]).concat(st.elim.map(e => e[0])) };
        html = kick + `<h3>Done!</h3><p>${st.place.length ? 'The digit is placed.' : `${st.elim.length} candidate${st.elim.length > 1 ? 's' : ''} removed.`} ` +
          `That's the ${def.name}: ${def.summary.charAt(0).toLowerCase() + def.summary.slice(1)}</p>` +
          trickHtml(def) +
          `<p>Practise until you can spot it without help: try example ${(L.ex + 1) % exN + 1} of ${exN}, or keep solving this grid yourself — Hint explains every next step.</p>`;
        btns.push({ label: 'Next example', action: () => openLesson(def.id, (L.ex + 1) % exN, true) });
        btns.push({ label: 'Keep solving', primary: true, action: () => { L.phase = 'practice'; S.hl = null; layoutForMode(); renderAll(); } });
      }
    }
    if (def.type === 'concept' || (L.phase !== 'intro' && L.phase !== 'deep')) html = linkRefs(html);
    card.innerHTML = html + after + '<div class="row">' + btns.map((b, i) => `<button class="cbtn ${b.primary ? 'primary' : ''}" data-i="${i}">${b.label}</button>`).join('') + '</div>';
    card.querySelectorAll('[data-i]').forEach(el => el.addEventListener('click', () => btns[+el.dataset.i].action()));
    card.scrollTop = 0;
    renderBoard();
  }
  function trickHtml(def) { return def.trick ? `<div class="trick"><b>Remember:</b><span>${def.trick}</span></div>` : ''; }
  // "Learn in depth": one idea per page
  function deepPages(def) {
    const pages = [
      { t: 'What it is', x: `<p>${def.what}</p>` },
      { t: 'Why it works', x: `<p>${def.why}</p>` },
      { t: 'Step by step', x: '<ol>' + def.how.map(h => `<li>${h}</li>`).join('') + '</ol>' }
    ];
    if (def.look) pages.push({ t: 'Where to look', x: `<p>${def.look}</p>` });
    if (def.mistakes) pages.push({ t: 'Common mistakes', x: '<ul>' + def.mistakes.map(m => `<li>${m}</li>`).join('') + '</ul>' });
    pages.push({ t: 'Remember it', x: trickHtml(def) + (def.related ? `<h4>Similar techniques</h4><p>${def.related}</p>` : '') +
      '<p>Now try it on a real grid. The more examples you do, the faster your eyes find it.</p>' });
    return pages;
  }
  function openCheatSheet() {
    const tech = self.LESSONS.filter(l => l.trick);
    openSheet('<h3>Memory tricks</h3><p style="margin:-6px 4px 12px;color:var(--muted);font-size:14px">One line for each technique. Tap one to open its lesson.</p>' +
      tech.map(l => `<button class="cheat" data-l="${l.id}"><b>${l.name}</b><span>${l.trick}</span></button>`).join(''));
    $('sheetBody').classList.add('tall');
    $('sheetBody').querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => { closeSheet(); openLesson(b.dataset.l); }));
  }
  function hasExtra() {
    const b = SE.basicCands(S.vals);
    for (let i = 0; i < 81; i++) if (b[i] !== S.lesson.cands[i]) return true;
    return false;
  }
  function findTip(def, st) {
    const unit = st.units && st.units.length ? SE.unitName(st.units[0]) : '';
    const d = st.place.length ? st.place[0][1] : (st.elim.length ? st.elim[0][1] : 0);
    switch (def.id) {
      case 'fullHouse': return `One unit is almost complete. Look at <b>${unit}</b> (highlighted): which cell is empty, and which digit is missing?`;
      case 'hiddenSingle': return `Look at <b>${unit}</b> (highlighted). Which digit is still missing there and has only one possible cell? Check where each missing digit is blocked.`;
      case 'nakedSingle': return 'One empty cell sees eight different digits in its row, column and box. Look for a cell with a single pencil mark.';
      case 'pointing': return `Look inside <b>${SE.unitName(st.units[0])}</b>. One digit's candidates all sit on the same line.`;
      case 'claiming': return `Look along <b>${unit}</b>. One digit's candidates there are all inside the same box.`;
      case 'nakedPair': case 'nakedTriple': case 'nakedQuad':
        return `Look at <b>${unit}</b>. Find ${def.id === 'nakedPair' ? 'two' : def.id === 'nakedTriple' ? 'three' : 'four'} cells whose candidates, together, use only that many digits.`;
      case 'hiddenPair': case 'hiddenTriple': case 'hiddenQuad':
        return `Look at <b>${unit}</b>. Count where each digit can go — some digits are limited to the same few cells.`;
      case 'xWing': case 'swordfish': case 'jellyfish':
        return `Focus on digit <b>${d}</b>. Find lines where it has only a few spots, and see whether those spots line up.`;
      case 'skyscraper': case 'twoStringKite': case 'simpleColoring':
        return `Focus on digit <b>${d}</b>. Look for rows, columns or boxes where ${d} has exactly two spots (strong links).`;
      case 'uniqueRect': return 'Look for four empty cells forming a rectangle in two boxes, three of them with the same two candidates.';
      case 'bug': return 'Almost every empty cell has exactly two candidates. Find the one that has three.';
      default: return `Look at the cells with two candidates, and digit <b>${d}</b>.`;
    }
  }

  // ---------- learn list ----------
  function renderLearn() {
    const groups = [];
    self.LESSONS.forEach(l => { let g = groups.find(x => x.name === l.group); if (!g) groups.push(g = { name: l.group, items: [] }); g.items.push(l); });
    const done = Object.keys(learned).length;
    $('learnList').innerHTML = `<p style="color:var(--muted);margin:8px 4px 0;font-size:14px">${done} of ${self.LESSONS.length} lessons done. Each technique explains the idea in simple words, gives you a trick to remember it, and has 12 real grids to practise on.</p>` +
      '<button class="cheat-btn" id="cheatBtn">Memory tricks<span>Every technique in one line — quick to revise</span></button>' +
      groups.map(g => `<div class="group-title">${g.name}</div>` + g.items.map(l =>
        `<button class="lesson-item" data-l="${l.id}"><span class="check ${learned[l.id] ? 'done' : ''}"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span>` +
        `<div class="li-text"><b>${l.name}</b><span>${l.summary}</span></div><span class="tag ${l.tag.split(' ')[0]}">${l.tag}</span></button>`).join('')).join('');
    $('learnList').querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => openLesson(b.dataset.l)));
    $('cheatBtn').addEventListener('click', openCheatSheet);
  }

  // ---------- stats screen ----------
  let statLevel = 'easy';
  function renderStats() {
    $('statTabs').innerHTML = LEVELS.map(l => `<button class="${l === statLevel ? 'on' : ''}" data-l="${l}">${LEVEL_NAME[l]}</button>`).join('');
    $('statTabs').querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => { statLevel = b.dataset.l; renderStats(); }));
    const s = stats[statLevel];
    const rate = s.started ? Math.round(s.won / s.started * 100) + '%' : '–';
    const items = [['Games started', s.started], ['Games won', s.won], ['Win rate', rate], ['Wins with no mistakes', s.noMistake],
      ['Best time', s.best ? fmtTime(s.best) : '–'], ['Average time', s.won ? fmtTime(s.total / s.won) : '–'],
      ['Current streak', s.streak], ['Best streak', s.bestStreak]];
    $('statGrid').innerHTML = items.map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('');
  }
  $('resetStats').addEventListener('click', () => openDialog('<h2>Reset statistics?</h2><p>All levels will be cleared. This cannot be undone.</p>', [
    { label: 'Reset', primary: true, action: () => { LEVELS.forEach(l => { stats[l] = emptyStat(); }); saveStats(); renderStats(); } },
    { label: 'Cancel', cancel: true }]));

  // ---------- settings ----------
  const SETTINGS = [
    ['theme', 'Theme', 'Follows your phone, or pick one', ['system', 'light', 'dark']],
    ['autoCheck', 'Check mistakes', 'Wrong digits turn red and count as mistakes'],
    ['limit', 'Mistake limit', 'The game ends after 3 mistakes (with a second chance)'],
    ['autoRemove', 'Auto-remove notes', 'Placing a digit removes it from notes in the same row, column and box'],
    ['hlArea', 'Highlight row, column & box', 'Shade the selected cell\'s row, column and box'],
    ['hlSame', 'Highlight same digits', 'Shade every cell (and note) with the selected digit'],
    ['hlDup', 'Show duplicates', 'Mark a digit red if it repeats in a row, column or box'],
    ['timer', 'Show timer', ''],
    ['vibrate', 'Vibration', ''],
    ['awake', 'Keep screen on', 'The screen won\'t turn off or lock while the app is open']
  ];
  function renderSettings() {
    $('settingsList').innerHTML = SETTINGS.map(([k, t, d, opts]) => `<div class="set-row"><div class="st"><b>${t}</b>${d ? `<span>${d}</span>` : ''}</div>` +
      (opts ? `<div class="seg">${opts.map(o => `<button data-k="${k}" data-v="${o}" class="${set[k] === o ? 'on' : ''}">${o[0].toUpperCase() + o.slice(1)}</button>`).join('')}</div>`
        : `<button class="switch ${set[k] ? 'on' : ''}" data-k="${k}" aria-label="${t}"></button>`) + '</div>').join('') +
      '<p style="color:var(--muted);font-size:13px;text-align:center;margin-top:18px">Works fully offline · no ads · no data collected</p>';
    $('settingsList').querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.k;
      set[k] = b.dataset.v != null ? b.dataset.v : !set[k];
      saveSettings(); if (k === 'theme') applyTheme(); if (k === 'awake') { applyAwake(); renderAwake(); } renderSettings();
    }));
  }

  // ---------- start ----------
  refreshHome();
  if (!store.get('seenRules', false)) { store.set('seenRules', true); }
  self.__sudoku = { get S() { return S; }, openLesson, newGame, input, whyIgnore, linkRefs };
})();
