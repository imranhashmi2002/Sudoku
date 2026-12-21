// Plays the app in headless Chrome at phone size with touch events and saves screenshots.
// Usage: node tests/ui-check.js <chrome.exe> <out-folder>   (SCHEME=dark for dark mode)
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const [chrome, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-ui-'));
const url = 'file:///' + path.resolve(__dirname, '../www/index.html').replace(/\\/g, '/');
const PORT = 9334;
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];

(async () => {
  let targets;
  for (let k = 0; k < 50; k++) { try { targets = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); if (targets.find(t => t.type === 'page')) break; } catch (e) { } await sleep(200); }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const waiting = new Map();
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' '));
  };
  const cdp = (method, params) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) errors.push('eval: ' + expr.slice(0, 60) + ' ' + (r.result.exceptionDetails.exception || {}).description); return r.result && r.result.result ? r.result.result.value : undefined; };
  const shot = async name => { const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.result.data, 'base64')); console.log('shot ' + name); };
  const touch = async (x, y) => {
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await sleep(40);
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(180);
  };
  const center = async sel => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const tap = async sel => { const c = await center(sel); if (!c) { errors.push('missing ' + sel); return; } await touch(c[0], c[1]); };
  const tapText = async (scope, text) => {
    const c = await js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(scope)})].find(b => b.textContent.trim().startsWith(${JSON.stringify(text)}) && b.offsetParent); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    if (!c) { errors.push('no button "' + text + '" in ' + scope); return; }
    await touch(c[0], c[1]);
  };
  const tapFirst = async (scope, texts) => {
    for (const t of texts) {
      const ok = await js(`!![...document.querySelectorAll(${JSON.stringify(scope)})].find(b => b.textContent.trim().startsWith(${JSON.stringify(t)}) && b.offsetParent)`);
      if (ok) return tapText(scope, t);
    }
    errors.push('none of ' + texts.join('/') + ' in ' + scope);
  };
  // click "Next" through a walkthrough until its last step (optionally screenshot each step)
  const hasBtn = (scope, t) => js(`!![...document.querySelectorAll(${JSON.stringify(scope)})].find(b => b.textContent.trim() === ${JSON.stringify(t)} && b.offsetParent)`);
  const throughSteps = async (scope, shotName) => {
    for (let k = 1; k < 8; k++) {
      if (shotName) await shot(shotName + '-step' + k);
      if (!(await hasBtn(scope, 'Next'))) return k;
      await tapText(scope, 'Next'); await sleep(150);
    }
  };
  const S = expr => js('(() => { const S = __sudoku.S; return ' + expr + '; })()');

  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 393, height: 851, deviceScaleFactor: 2, mobile: true });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: process.env.SCHEME || 'light' }] });
  await cdp('Page.navigate', { url }); await sleep(1000);

  await shot('01-home');
  await tap('#newGameBtn'); await sleep(300); await shot('02-difficulty');
  await tap('[data-level="medium"]'); await sleep(400); await shot('03-medium-new');

  // tap an empty cell and place the right digit, then a wrong one somewhere else
  const empties = await S('S.vals.map((v,i)=>v?-1:i).filter(i=>i>=0)');
  const a = empties[0], b = empties[1];
  await tap(`#board .cell[data-i="${a}"]`);
  const right = await S(`S.sol[${a}]`);
  await tap(`#numpad .num:nth-child(${right})`); await sleep(300);
  await tap(`#board .cell[data-i="${b}"]`);
  const wrongD = (await S(`S.sol[${b}]`)) % 9 + 1;
  await tap(`#numpad .num:nth-child(${wrongD})`); await sleep(300);
  console.log('right digit placed:', await S(`S.vals[${a}]`) === right, '| mistakes after wrong digit:', await S('S.mistakes'));
  await shot('04-placed-and-mistake');
  await tap('#undoBtn'); await sleep(200);
  console.log('undo removed wrong digit:', await S(`S.vals[${b}]`) === 0);

  // notes mode
  await tap('#notesBtn'); await tap(`#board .cell[data-i="${b}"]`);
  await tap('#numpad .num:nth-child(2)'); await tap('#numpad .num:nth-child(5)'); await sleep(200);
  await shot('05-notes');
  await tap('#notesBtn');
  // fast pencil + hint
  await tap('#pencilBtn'); await sleep(300); await shot('06-fast-pencil');
  await tap('#hintBtn'); await sleep(400); await shot('07-hint');
  console.log('hint title:', await js(`document.querySelector('#hintCard h3').textContent`));
  await throughSteps('#hintCard .cbtn');
  await tapFirst('#hintCard .cbtn', ['Place it', 'Apply']); await sleep(300);
  // keep using hints until a non-single technique appears
  let title = '';
  for (let k = 0; k < 60; k++) {
    await tap('#hintBtn'); await sleep(120);
    title = await js(`document.querySelector('#hintCard h3') ? document.querySelector('#hintCard h3').textContent : ''`);
    if (!/Single|Full House/.test(title)) break;
    const info = await js(`(() => { const c = document.querySelector('#hintCard'); return c.className + ' | ' + [...c.querySelectorAll('.cbtn')].map(b => b.textContent + '@' + Math.round(b.getBoundingClientRect().top)).join(',') + ' | win ' + innerHeight; })()`);
    if (k < 3 || !info.includes('Place it@')) console.log('hint', k, title, info);
    await throughSteps('#hintCard .cbtn');
    await tapText('#hintCard .cbtn', 'Place it');
  }
  console.log('first non-single hint:', title);
  await shot('08-hint-technique');
  await tapText('#hintCard .cbtn', 'Close');

  // finish the puzzle through the real input path
  const left = await S('S.vals.map((v,i)=>v?-1:i).filter(i=>i>=0)');
  for (const i of left) await js(`(() => { const S = __sudoku.S; S.sel = ${i}; __sudoku.input(S.sol[${i}]); })()`);
  await sleep(1200); await shot('09-won');
  console.log('win dialog:', await js(`document.querySelector('#dialogBody h2').textContent`));
  await tapText('#dialogBody .cbtn', 'Home'); await sleep(300);

  // blocked note + red glow, then auto complete
  await tap('#newGameBtn'); await tap('[data-level="easy"]'); await sleep(400);
  const clashCase = await js(`(() => { const S = __sudoku.S; for (let i = 0; i < 81; i++) if (!S.vals[i]) for (let d = 1; d <= 9; d++)
    if (SE.PEERS[i].some(p => S.vals[p] === d)) return [i, d]; })()`);
  await tap('#notesBtn'); await tap(`#board .cell[data-i="${clashCase[0]}"]`);
  await js(`document.querySelectorAll('#numpad .num')[${clashCase[1] - 1}].click()`); await sleep(250);
  await shot('09b-note-clash');
  console.log('blocked note added:', await js(`!!(__sudoku.S.notes[${clashCase[0]}] & (1 << ${clashCase[1]}))`),
    '| glowing cells:', await js(`document.querySelectorAll('#board .cell.clash').length`));
  await sleep(1800);
  console.log('glow gone after 3 pulses:', await js(`document.querySelectorAll('#board .cell.clash').length === 0`));
  await tap('#notesBtn');
  console.log('auto button before 60%:', await js(`!document.getElementById('autoBtn').classList.contains('hidden')`));
  await js(`(() => { const S = __sudoku.S; const e = []; for (let i = 0; i < 81; i++) if (!S.givens[i]) e.push(i);
    e.slice(0, Math.ceil(e.length * 0.6)).forEach(i => { S.sel = i; __sudoku.input(S.sol[i]); }); })()`); await sleep(500);
  console.log('auto button at 60%:', await js(`!document.getElementById('autoBtn').classList.contains('hidden') && document.getElementById('autoPct').textContent`));
  await shot('09c-auto-button');
  await tap('#autoBtn'); await sleep(2600);
  console.log('after auto complete:', await js(`document.querySelector('#dialogBody h2') && document.querySelector('#dialogBody h2').textContent`));
  await shot('09d-auto-done');
  await tapText('#dialogBody .cbtn', 'Home'); await sleep(300);

  // learn
  await tapText('.btn', 'Learn techniques'); await sleep(300); await shot('10-learn-list');
  await js(`window.scrollTo(0,0)`);
  await tap('#cheatBtn'); await sleep(300); await shot('10b-memory-tricks');
  await js(`document.querySelector('#sheet').click()`); await sleep(200);
  // learn in depth: walk every page of one lesson
  await js(`__sudoku.openLesson('xWing')`); await sleep(300);
  await tapText('#lessonCard .cbtn', 'Learn in depth'); await sleep(200); await shot('10c-xwing-deep-1');
  for (let k = 0; k < 5; k++) { await tapText('#lessonCard .cbtn', 'Next'); await sleep(100); }
  await shot('10d-xwing-deep-last');
  await tap('#gameBack'); await sleep(200);
  for (const id of ['xWing', 'hiddenSingle', 'simpleColoring', 'skyscraper', 'twoStringKite', 'xyWing']) {
    await js(`__sudoku.openLesson('${id}')`); await sleep(1000);
    await shot(`11-${id}-intro`);
    await tapText('#lessonCard .cbtn', 'Try it'); await sleep(200);
    const pencil = await js(`!!document.querySelector('#lessonCard .cbtn') && document.querySelector('#lessonCard .cbtn').textContent`);
    if (pencil === 'Fast Pencil') { await tapText('#lessonCard .cbtn', 'Fast Pencil'); await sleep(200); }
    await shot(`12-${id}-find`);
    await tapText('#lessonCard .cbtn', 'Show me'); await sleep(300);
    console.log(id, 'walkthrough steps:', await throughSteps('#lessonCard .cbtn', `13-${id}`),
      '| lines drawn:', await js('document.querySelectorAll("#board .overlay line").length'), '| roles:', await js('[...document.querySelectorAll("#lessonCard .role b")].map(b => b.textContent).join(", ")'));
    console.log(id, 'names to tap:', await js('document.querySelectorAll("#lessonCard a.ref").length'),
      '| why box:', await js('!!document.querySelector("#lessonCard .why")'));
    await js('document.querySelector("#lessonCard a.ref") && document.querySelector("#lessonCard a.ref").click()'); await sleep(250);
    console.log(id, 'cells glowing after tapping a name:', await js('document.querySelectorAll("#board .cell.ping").length'));
    await shot(`13b-${id}-tapped-name`);
    await tapText('#lessonCard .cbtn', id === 'hiddenSingle' ? 'Place it' : 'Remove'); await sleep(200); await shot(`14-${id}-done`);
    await js(`history.length`);
    await tap('#gameBack'); await sleep(200);
  }
  // practice mode on a lesson
  await js(`__sudoku.openLesson('nakedPair')`); await sleep(200);
  await tapText('#lessonCard .cbtn', 'Try it'); await tapText('#lessonCard .cbtn', 'Fast Pencil');
  await tapText('#lessonCard .cbtn', 'Show me'); await throughSteps('#lessonCard .cbtn'); await tapText('#lessonCard .cbtn', 'Remove'); await tapText('#lessonCard .cbtn', 'Keep solving'); await sleep(200);
  await tap('#hintBtn'); await sleep(300); await shot('15-lesson-practice-hint');
  await tap('#gameBack'); await sleep(200); await tap('#learn [data-back]'); await sleep(200);
  // rules concept lesson
  await tap('#rulesBtn'); await sleep(300); await tapText('#lessonCard .cbtn', 'Next'); await tapText('#lessonCard .cbtn', 'Next'); await tapText('#lessonCard .cbtn', 'Next'); await tapText('#lessonCard .cbtn', 'Next'); await sleep(200);
  await shot('16-rules-peers');
  await tap('#gameBack'); await sleep(200);

  // "why ignore" notes across every lesson example
  console.log('why-ignore notes:', await js(`(() => { const out = {}; const W = __sudoku.whyIgnore;
    for (const id in SD.lessons) { let n = 0; SD.lessons[id].forEach(e => { const g = SE.fromStr(e.p);
      const c = e.c ? (() => { const c = new Uint16Array(81); for (let i = 0; i < 81; i++) c[i] = parseInt(e.c.substr(i*2,2),36); return c; })() : SE.basicCands(g);
      const st = SE.TECH[id].find(g, c); if (/why-t/.test(W(st, c))) n++; }); if (n) out[id] = n; }
    return JSON.stringify(out); })()`));
  // keep screen on button
  await tap('#newGameBtn'); await tap('[data-level="easy"]'); await sleep(300);
  await tap('#awakeBtn'); await sleep(200);
  console.log('keep screen on:', await js('JSON.parse(localStorage.getItem("sd.settings")).awake'), await js('document.getElementById("awakeBtn").classList.contains("on")'));
  await shot('21b-awake-on');
  await tap('#awakeBtn'); await sleep(200);
  console.log('keep screen off again:', await js('!JSON.parse(localStorage.getItem("sd.settings")).awake'));
  await tap('#gameBack'); await sleep(200);

  // every lesson example: the engine must find its step
  const lessonCheck = await js(`(() => { const bad = []; let n = 0; for (const id in SD.lessons) SD.lessons[id].forEach((e, k) => { n++; const g = SE.fromStr(e.p); const c = e.c ? (() => { const c = new Uint16Array(81); for (let i = 0; i < 81; i++) c[i] = parseInt(e.c.substr(i*2,2),36); return c; })() : SE.basicCands(g); if (!SE.TECH[id].find(g, c)) bad.push(id + '#' + k); }); return n + ' examples, missing: ' + (bad.join(',') || 'none'); })()`);
  console.log('lesson examples:', lessonCheck);
  const lessonsWithoutData = await js(`LESSONS.filter(l => l.type === 'tech' && !(SD.lessons[l.id] || []).length).map(l => l.id).join(',') || 'none'`);
  console.log('tech lessons without examples:', lessonsWithoutData);

  // dark mode: settings, stats, expert game with hint
  await js(`localStorage.setItem('sd.settings', JSON.stringify({ theme: 'dark' }))`);
  await cdp('Page.reload'); await sleep(900);
  await shot('17-home-dark');
  await tap('[data-go="settings"]'); await sleep(200); await shot('18-settings-dark'); await tap('#settings [data-back]');
  await tap('[data-go="stats"]'); await sleep(200); await tap('#statTabs [data-l="medium"]'); await sleep(100); await shot('19-stats-dark'); await tap('#stats [data-back]');
  await tap('#newGameBtn'); await tap('[data-level="expert"]'); await sleep(300);
  await tap('#pencilBtn'); await sleep(200);
  await tap('#board .cell[data-i="40"]'); await sleep(100);
  await shot('20-expert-dark-pencil');
  await tap('#pauseBtn'); await sleep(200); await shot('21-paused'); await tap('#resumeBtn');

  console.log(errors.length ? 'JS ERRORS:\n' + errors.join('\n') : 'no JS errors');
  ws.close(); proc.kill();
  process.exit(0);
})().catch(e => { console.error(e); proc.kill(); process.exit(1); });
