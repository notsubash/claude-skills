#!/usr/bin/env node
// Build one self-contained HTML page for reading traces and labeling them by keyboard. It makes no network requests.
//
//   make-review.mjs traces.jsonl [--out review.html] [--modes a,b] [--show x,y] [--hide z] [--reviewer asha]
//
// Input: .jsonl, .json (an array) or .csv; every trace needs a unique id (id, case_id or trace_id).
// Without --modes: one PASS / FAIL / UNRESOLVED verdict and a note per trace, for the first read.
// With --modes: one verdict per failure mode, for labeling against a rubric.
// Fields that look like someone's verdict (judge, score, label, ...) are left out so they can't sway the reader;
// --show lists exactly the fields to display instead. Export gives a CSV that eval-stats.mjs reads.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseCsv, ID } from './csv.mjs';

const die = (m) => { console.error(`error: ${m}`); process.exit(2); };
const argv = process.argv.slice(2), opt = {}, files = [];
while (argv.length) {
  const a = argv.shift();
  if (!a.startsWith('--')) files.push(a);
  else if (['--out', '--modes', '--show', '--hide', '--reviewer'].includes(a) && argv.length) opt[a.slice(2)] = argv.shift();
  else die(`unknown option or missing value: ${a}`);
}
if (files.length !== 1) die('usage: make-review.mjs traces.jsonl [--out review.html] [--modes a,b] [--show x,y] [--hide z] [--reviewer name]');
const names = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);

const [path] = files;
let traces;
try {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  if (/\.csv$/i.test(path)) {
    const [head = [], ...body] = parseCsv(text);
    traces = body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
  } else if (/\.json$/i.test(path)) traces = JSON.parse(text);
  else traces = text.split('\n').filter((l) => l.trim()).map((l, i) => { try { return JSON.parse(l); } catch (e) { throw new Error(`line ${i + 1}: ${e.message}`); } });
} catch (e) { die(`${path}: ${e.message}`); }
if (!Array.isArray(traces) || !traces.length || traces.some((t) => !t || typeof t !== 'object' || Array.isArray(t))) die(`${path}: expected a non-empty list of objects`);

const fields = [...new Set(traces.flatMap(Object.keys))];
const idField = fields.find((f) => ID.test(f));
if (!idField) die(`${path}: needs an id field (id, case_id or trace_id); found: ${fields.join(', ')}`);
const ids = traces.map((t) => String(t[idField] ?? '').trim());
if (ids.includes('')) die(`${path}: trace ${ids.indexOf('') + 1} has no id`);
const twice = ids.find((id, i) => ids.indexOf(id) !== i);
if (twice) die(`${path}: id ${twice} appears twice`);

const show = names(opt.show), hide = names(opt.hide), modes = names(opt.modes);
const unknown = [...show, ...hide].filter((f) => !fields.includes(f));
if (unknown.length) die(`no field called ${unknown.join(', ')}; found: ${fields.join(', ')}`);
if (modes.some((m) => ID.test(m) || m === 'note')) die('a mode can\'t be called id or note');
const sways = (f) => /(judge|verdict|label|score|grade|rating|passed|failure_mode)/i.test(f);
const rest = fields.filter((f) => f !== idField);
const shown = (show.length ? show : rest.filter((f) => !sways(f))).filter((f) => !hide.includes(f));
if (!shown.length) die('nothing left to show; name the fields with --show');

const same = (f) => traces.length > 1 && traces.every((t) => JSON.stringify(t[f]) === JSON.stringify(traces[0][f]));
const data = {
  key: `ai-evals:${opt.reviewer || ''}:${modes.join()}:${ids.join('|')}`,
  columns: modes.length ? modes : ['verdict'], reviewer: opt.reviewer || '',
  fields: shown.map((name) => ({ name, repeated: same(name) })),
  traces: traces.map((t, i) => ({ id: ids[i], values: shown.map((f) => t[f] ?? null) })),
};
// "<" is escaped so that trace text such as "</script>" can't end the script block.
const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Trace review</title>
<style>
:root{color-scheme:light dark;--line:light-dark(#d5d9df,#3a3f47);--soft:light-dark(#f4f5f7,#22262c);--dim:light-dark(#5b6470,#a0a8b4);--go:light-dark(#0b57d0,#8ab4f8)}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:16px/1.55 system-ui,sans-serif}
header,footer{position:sticky;background:Canvas;padding:10px 20px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;z-index:1}
header{top:0;border-bottom:1px solid var(--line)}footer{bottom:0;border-top:1px solid var(--line);align-items:flex-start}
main{flex:1;width:100%;max-width:860px;margin:0 auto;padding:20px}h1{font-size:16px;margin:0;font-variant-numeric:tabular-nums}
.grow{flex:1}.dim{color:var(--dim);font-size:14px}
section{margin:0 0 24px}h2,summary{font-size:13px;font-weight:600;color:var(--dim);margin:0 0 6px}summary{cursor:pointer}
.text{white-space:pre-wrap;overflow-wrap:anywhere}pre{margin:0;padding:10px;background:var(--soft);border-radius:6px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}
.msg{border-left:3px solid var(--line);padding:2px 0 2px 12px;margin:0 0 12px}.msg.user{border-color:light-dark(#0b57d0,#8ab4f8)}.msg.assistant{border-color:light-dark(#137333,#81c995)}.msg.tool{border-color:light-dark(#b06000,#fdd663)}
button,select{font:inherit;padding:6px 12px;border:1px solid var(--line);border-radius:6px;background:var(--soft);color:inherit;cursor:pointer}
:focus-visible{outline:2px solid var(--go);outline-offset:2px}
button[aria-pressed=true]{color:#fff;border-color:transparent}button[data-v=PASS][aria-pressed=true]{background:#137333}button[data-v=FAIL][aria-pressed=true]{background:#b3261e}button[data-v=UNRESOLVED][aria-pressed=true]{background:#5b6470}
.row{display:flex;gap:8px;align-items:center;padding:3px 8px;border-left:3px solid transparent}.row.on{border-color:var(--go)}.row b{min-width:9em;font-weight:500}
textarea{flex:1;min-width:260px;min-height:76px;font:inherit;padding:8px;border:1px solid var(--line);border-radius:6px;background:Field;color:FieldText}
</style></head><body>
<header><h1 id="where"></h1><select id="jump" aria-label="Go to trace"></select><span class="dim" id="done"></span><span class="grow"></span>
<button id="prev">Previous</button><button id="next">Next</button><button id="todo">Next unlabeled</button><button id="export">Export CSV</button></header>
<main id="trace"></main>
<footer><div id="rows"></div><textarea id="note" aria-label="Note" placeholder="What went wrong first, in plain words?"></textarea>
<div class="dim">1 pass, 2 fail, 3 unresolved. Left and right arrows: trace.<br><span id="hint"></span>N: note, Esc: leave it.<br><span id="saved" role="status"></span></div></footer>
<script id="data" type="application/json">${json}</script>
<script>
const D = JSON.parse(document.getElementById('data').textContent), $ = (id) => document.getElementById(id);
const V = ['PASS', 'FAIL', 'UNRESOLVED'];
let at = 0, row = 0, labels = {}, dirty = false;
try { labels = JSON.parse(localStorage.getItem(D.key)) || {}; } catch { labels = {}; }
const of = (id) => (labels[id] ??= {});
const complete = (t) => D.columns.every((c) => labels[t.id]?.[c]);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const text = (v) => typeof v === 'string' ? el('div', 'text', v) : el('pre', '', JSON.stringify(v, null, 2));

function value(v) {
  if (typeof v === 'string' && /^\\s*[\\[{]/.test(v)) { try { v = JSON.parse(v); } catch {} }
  if (v === null || v === '') return el('div', 'dim', 'empty');
  if (Array.isArray(v) && v.length && v.every((m) => m && typeof m === 'object' && 'role' in m)) {
    const box = el('div');
    for (const { role, content, ...more } of v) {
      const m = el('div', 'msg ' + (/tool|function/.test(role) ? 'tool' : ['user', 'assistant'].includes(role) ? role : ''));
      m.append(el('h2', '', role));
      if (content != null && content !== '') m.append(text(content));
      if (Object.keys(more).length) m.append(text(more));
      box.append(m);
    }
    return box;
  }
  return text(v);
}

function save() {
  dirty = true;
  try { localStorage.setItem(D.key, JSON.stringify(labels)); $('saved').textContent = 'Saved in this browser. Export when done.'; }
  catch { $('saved').textContent = 'This browser can\\'t save. Export before closing.'; }
}
function status() {
  const n = D.traces.filter(complete).length;
  $('where').textContent = (at + 1) + ' of ' + D.traces.length;
  $('done').textContent = n + ' labeled';
  $('jump').value = at;
  const mine = labels[D.traces[at].id] || {};
  [...$('rows').children].forEach((r, i) => {
    r.classList.toggle('on', D.columns.length > 1 && i === row);
    for (const b of r.querySelectorAll('button')) b.setAttribute('aria-pressed', mine[D.columns[i]] === b.dataset.v);
  });
}
function go(i) {
  if (i < 0 || i >= D.traces.length) return;
  at = i; row = 0;
  const t = D.traces[at];
  $('trace').replaceChildren(...D.fields.map((f, k) => {
    const v = t.values[k], s = el('section');
    const long = typeof v !== 'string' && !Array.isArray(v) && JSON.stringify(v).length > 1500;
    if (f.repeated || long) { const d = el('details'); d.append(el('summary', '', f.name + (f.repeated ? ' (same in every trace)' : '')), value(v)); s.append(d); }
    else s.append(el('h2', '', f.name), value(v));
    return s;
  }));
  $('note').value = labels[t.id]?.note || '';
  scrollTo(0, 0); status();
}
function mark(i, v) {
  const mine = of(D.traces[at].id), c = D.columns[i];
  mine[c] = mine[c] === v ? '' : v;
  row = Math.min(i + 1, D.columns.length - 1); save(); status();
}
D.columns.forEach((c, i) => {
  const r = el('div', 'row');
  if (D.columns.length > 1 || c !== 'verdict') r.append(el('b', '', c));
  for (const v of V) { const b = el('button', '', v[0] + v.slice(1).toLowerCase()); b.dataset.v = v; b.onclick = () => mark(i, v); r.append(b); }
  $('rows').append(r);
});
D.traces.forEach((t, i) => { const o = el('option', '', t.id); o.value = i; $('jump').append(o); });
if (D.columns.length > 1) $('hint').textContent = 'Up and down arrows: failure mode. ';
$('jump').onchange = (e) => { go(+e.target.value); e.target.blur(); };
$('prev').onclick = () => go(at - 1); $('next').onclick = () => go(at + 1);
$('todo').onclick = () => { const n = D.traces.length; for (let k = 1; k <= n; k++) if (!complete(D.traces[(at + k) % n])) return go((at + k) % n); $('saved').textContent = 'Every trace is labeled.'; };
$('note').oninput = (e) => { of(D.traces[at].id).note = e.target.value; save(); };
const cell = (s) => /[",\\r\\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
const csv = () => [['id', ...D.columns, 'note'], ...D.traces.map((t) => [t.id, ...D.columns.map((c) => labels[t.id]?.[c] || ''), labels[t.id]?.note || ''])].map((r) => r.map(cell).join(',')).join('\\n') + '\\n';
$('export').onclick = () => {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' }));
  a.download = 'labels' + (D.reviewer ? '-' + D.reviewer.replace(/[^\\w-]+/g, '_') : '') + '.csv'; a.click(); dirty = false; $('saved').textContent = 'Exported ' + a.download;
};
addEventListener('keydown', (e) => {
  if (e.target === $('note')) { if (e.key === 'Escape') $('note').blur(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.target === $('jump')) return;
  const k = { ArrowLeft: () => go(at - 1), ArrowRight: () => go(at + 1), n: () => $('note').focus(), 1: () => mark(row, V[0]), 2: () => mark(row, V[1]), 3: () => mark(row, V[2]) }[e.key];
  if (k) { e.preventDefault(); k(); }
  else if (D.columns.length > 1 && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); row = Math.max(0, Math.min(D.columns.length - 1, row + (e.key === 'ArrowUp' ? -1 : 1))); status(); }
});
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
go(0);
</script></body></html>
`;
const out = opt.out || 'review.html';
if (existsSync(out) && !readFileSync(out, 'utf8').includes('<title>Trace review</title>')) die(`${out} exists and isn't a review page; pick another name with --out`);
writeFileSync(out, page);
console.log(`ok  ${traces.length} traces -> ${out}`);
console.log(`showing: ${shown.join(', ')}`);
const left = rest.filter((f) => !shown.includes(f));
if (left.length) console.log(`left out: ${left.join(', ')} (tell the reviewer; use --show to choose the fields)`);
console.log('The page contains the trace text itself: treat it like the traces, and keep it out of git if they are private.');
