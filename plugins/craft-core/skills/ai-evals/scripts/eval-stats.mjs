#!/usr/bin/env node
// Statistics for LLM evals, from a CSV with an `id` column and one PASS/FAIL column per failure mode.
//
//   eval-stats.mjs rates   results.csv [--gate mode=0.95 ...]     pass rate per mode with a 95% interval; gates for CI
//   eval-stats.mjs agree   labels.csv rater_a rater_b             two reviewers: agreement, Cohen's kappa, disagreements
//   eval-stats.mjs judge   labels.csv human judge [--flagged k/n] judge vs human labels; corrected production failure rate
//   eval-stats.mjs compare before.csv after.csv                   per case: fixed, broken, exact McNemar p-value
//
// agree and judge also take two files, joined on id: `agree asha.csv:invents_policy ben.csv:invents_policy`.
// Repeat a case's id on several rows for repeated trials. A case then passes only if every trial passes.
// Any value other than PASS or FAIL (blank, UNRESOLVED, UNKNOWN, ERROR, ...) counts as "no verdict", never as a pass.
// Exit codes: 0 ok, 1 a gate failed, 2 bad input.
import { readFileSync } from 'node:fs';
import { parseCsv, ID } from './csv.mjs';

const die = (m) => { console.error(`error: ${m}`); process.exit(2); };
const Z = 1.959964;
const pct = (x) => `${(100 * x).toFixed(1)}%`;
const range = ([lo, hi]) => `${pct(lo)} to ${pct(hi)}`;
const clip = (x) => Math.max(0, Math.min(1, x));

// --- input -------------------------------------------------------------------------------------

function load(path) {
  let text;
  try { text = readFileSync(path, 'utf8'); } catch (e) { die(`can't read ${path} (${e.code})`); }
  let head, body;
  try { [head, ...body] = parseCsv(text); } catch (e) { die(`${path}: ${e.message}`); }
  if (!head || !body.length) die(`${path}: needs a header row and at least one data row`);
  const cols = head.map((h) => h.trim());
  const idCol = cols.findIndex((c) => ID.test(c));
  if (idCol < 0) die(`${path}: needs an id column (id, case_id or trace_id); found: ${cols.join(', ')}`);
  const rows = body.map((r, i) => {
    if (r.length !== cols.length) die(`${path}: data row ${i + 1} has ${r.length} cells, the header has ${cols.length} (unquoted comma?)`);
    const id = r[idCol].trim();
    if (!id) die(`${path}: data row ${i + 1} has no id`);
    return { id, cells: r };
  });
  return { path, cols, idCol, rows };
}

const verdict = (s) => { const v = s.trim().toUpperCase(); return v === 'PASS' || v === 'FAIL' ? v : null; };
const column = (t, name) => { const i = t.cols.indexOf(name); if (i < 0) die(`${t.path}: no column "${name}"; found: ${t.cols.join(', ')}`); return i; };
// Failure-mode columns: most filled cells are a verdict or a known "couldn't decide" word. Notes and prompts are skipped.
const NONE = /^(UNRESOLVED|UNKNOWN|ERROR|TIMEOUT|N\/A)$/i;
const modes = (t) => t.cols.filter((_, i) => {
  if (i === t.idCol) return false;
  const filled = t.rows.map((r) => r.cells[i].trim()).filter(Boolean);
  return filled.length && filled.filter((c) => verdict(c) || NONE.test(c)).length > filled.length / 2;
});

// One entry per case: FAIL if any trial failed, no verdict if any trial is missing one, else PASS.
function byCase(t, name) {
  const i = column(t, name), out = new Map();
  for (const r of t.rows) out.set(r.id, [...(out.get(r.id) || []), verdict(r.cells[i])]);
  return new Map([...out].map(([id, v]) => [id, {
    trials: v.length, any: v.includes('PASS'), all: v.includes('FAIL') ? 'FAIL' : v.includes(null) ? null : 'PASS',
  }]));
}

// --- statistics --------------------------------------------------------------------------------

function wilson(k, n) {
  const p = k / n, d = 1 + Z * Z / n, mid = (p + Z * Z / (2 * n)) / d;
  const half = (Z / d) * Math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n));
  return [clip(mid - half), clip(mid + half)];
}

// Exact two-sided McNemar: with no real change, each flipped case is a fair coin toss.
function mcnemar(fixed, broken) {
  const n = fixed + broken;
  let term = 0.5 ** n, tail = 0;
  for (let i = 0; i <= Math.min(fixed, broken); i++) { tail += term; term *= (n - i) / (i + 1); }
  return Math.min(1, 2 * tail);
}

// Rogan-Gladen correction with the adjusted interval of Lee et al. (arXiv 2511.21140).
// p: share the judge flagged of n; catches: share of m1 real failures it flags; clears: share of m0 good ones it passes.
function correctedRate(p, n, catches, m1, clears, m0) {
  const point = clip((p + clears - 1) / (clears + catches - 1));
  const z2 = Z * Z, P = (n * p + z2 / 2) / (n + z2), q0 = (m0 * clears + 1) / (m0 + 2), q1 = (m1 * catches + 1) / (m1 + 2);
  const v0 = q0 * (1 - q0) / (m0 + 2), v1 = q1 * (1 - q1) / (m1 + 2), J = q0 + q1 - 1;
  const th = (P + q0 - 1) / J, shift = 2 * z2 * (-(1 - th) * v0 + th * v1);
  const se = Math.sqrt(P * (1 - P) / (n + z2) + (1 - th) ** 2 * v0 + th ** 2 * v1) / J;
  return { point, ci: [clip(th + shift - Z * se), clip(th + shift + Z * se)] };
}

// --- commands ----------------------------------------------------------------------------------

const argv = process.argv.slice(2);
const cmd = argv.shift();
const flags = { gate: [], flagged: [] }, args = [];
while (argv.length) {
  const a = argv.shift();
  if (!a.startsWith('--')) args.push(a);
  else if (flags[a.slice(2)] && argv.length) flags[a.slice(2)].push(argv.shift());
  else die(`unknown option or missing value: ${a}`);
}
const need = (n, usage) => { if (args.length !== n) die(`usage: eval-stats.mjs ${usage}`); };

if (cmd === 'rates') {
  need(1, 'rates results.csv [--gate mode=0.95 ...]');
  const t = load(args[0]);
  const gates = new Map(flags.gate.map((g) => {
    const m = g.match(/^(.+)=([\d.]+)$/);
    if (!m || !(Number(m[2]) >= 0 && Number(m[2]) <= 1)) die(`--gate wants mode=share between 0 and 1, got "${g}"`);
    column(t, m[1]);
    return [m[1], Number(m[2])];
  }));
  const names = [...new Set([...modes(t), ...gates.keys()])];
  if (!names.length) die(`${t.path}: no PASS/FAIL columns found`);
  const skipped = t.cols.filter((c, i) => i !== t.idCol && !names.includes(c));
  if (skipped.length) console.log(`not PASS/FAIL columns, skipped: ${skipped.join(', ')}`);
  const failed = [];
  for (const name of names) {
    const all = [...byCase(t, name).values()], done = all.filter((c) => c.all), k = Math.max(...all.map((c) => c.trials));
    const pass = done.filter((c) => c.all === 'PASS').length, missing = all.length - done.length;
    const extra = [];
    if (k > 1) extra.push(`every one of ${k} trials passed; at least one passed: ${pct(all.filter((c) => c.any).length / all.length)}`);
    if (all.some((c) => c.trials !== k)) extra.push('trial counts differ between cases');
    if (missing) extra.push(`${missing} case(s) with no verdict left out`);
    console.log(`${name}: ${done.length ? `${pass}/${done.length} pass, ${pct(pass / done.length)} (95% interval ${range(wilson(pass, done.length))})` : 'no verdicts'}${extra.length ? ` [${extra.join('; ')}]` : ''}`);
    if (!gates.has(name)) continue;
    // A crashed judge must not look like a pass, so missing verdicts fail a gate.
    if (missing) failed.push(`${name}: ${missing} case(s) have no verdict`);
    else if (pass / done.length < gates.get(name)) failed.push(`${name}: ${pct(pass / done.length)} is below its ${pct(gates.get(name))} gate`);
  }
  if (failed.length) { console.error(failed.map((f) => `FAIL ${f}`).join('\n')); process.exit(1); }
  if (gates.size) console.log(`ok  ${gates.size} gate(s) passed`);
} else if (cmd === 'agree' || cmd === 'judge') {
  const usage = `${cmd} labels.csv ${cmd === 'agree' ? 'rater_a rater_b' : 'human_column judge_column [--flagged k/n]'}, or ${cmd} a.csv:column b.csv:column`;
  let all, nameA, nameB;
  if (args.length === 3) {
    const t = load(args[0]), a = column(t, args[1]), b = column(t, args[2]);
    [nameA, nameB] = args.slice(1);
    all = t.rows.map((r) => ({ id: r.id, a: verdict(r.cells[a]), b: verdict(r.cells[b]) }));
  } else {
    need(2, usage);
    const [A, B] = args.map((arg) => {
      const cut = arg.lastIndexOf(':');
      if (cut < 2) die(`usage: eval-stats.mjs ${usage}`); // "C:\\x.csv" has no column part
      const t = load(arg.slice(0, cut)), i = column(t, arg.slice(cut + 1)), m = new Map();
      for (const r of t.rows) { if (m.has(r.id)) die(`${t.path}: id ${r.id} appears twice; joining needs one row per id`); m.set(r.id, verdict(r.cells[i])); }
      return m;
    });
    [nameA, nameB] = args.map((a) => a.split(/[\\/]/).pop());
    all = [...A].filter(([id]) => B.has(id)).map(([id, a]) => ({ id, a, b: B.get(id) }));
    const alone = A.size + B.size - 2 * all.length;
    if (alone) console.log(`${alone} id(s) are in only one of the files and were left out`);
  }
  const both = all.filter((r) => r.a && r.b), n = both.length;
  if (!n) die('no row has a PASS/FAIL in both columns');
  if (cmd === 'agree' && all.length > n) console.log(`${all.length - n} row(s) left out: no PASS/FAIL in one of the columns`);
  const ids = (x, y) => both.filter((r) => r.a === x && r.b === y).map((r) => r.id);
  const list = (label, l) => console.log(`${label} (${l.length}): ${l.join(', ') || 'none'}`);
  const missed = ids('FAIL', 'PASS'), alarms = ids('PASS', 'FAIL');
  const caught = ids('FAIL', 'FAIL').length, cleared = ids('PASS', 'PASS').length;
  const bad = caught + missed.length, good = cleared + alarms.length;
  const agree = (caught + cleared) / n;

  if (cmd === 'agree') {
    const flaggedB = caught + alarms.length;
    const chance = (bad * flaggedB + good * (n - flaggedB)) / (n * n);
    console.log(`agreement: ${caught + cleared}/${n}, ${pct(agree)}; by chance alone: ${pct(chance)}`);
    if (chance === 1) console.log("Cohen's kappa: undefined, both used a single label. Add traces with the other one.");
    else {
      const kappa = (agree - chance) / (1 - chance);
      console.log(`Cohen's kappa: ${kappa.toFixed(2)} (${kappa > 0.8 ? 'strong' : kappa >= 0.6 ? 'acceptable' : 'too low: fix the rubric before building on these labels'})`);
    }
    list(`${nameA} FAIL, ${nameB} PASS`, missed);
    list(`${nameA} PASS, ${nameB} FAIL`, alarms);
  } else {
    if (!bad || !good) die(`human labels need both PASS and FAIL (found ${good} PASS, ${bad} FAIL)`);
    const catches = caught / bad, clears = cleared / good;
    console.log(`failures caught (recall on FAIL): ${caught}/${bad}, ${pct(catches)} (95% interval ${range(wilson(caught, bad))})`);
    console.log(`good ones passed:                 ${cleared}/${good}, ${pct(clears)} (95% interval ${range(wilson(cleared, good))})`);
    console.log(`raw agreement: ${pct(agree)}; a judge that always says PASS would get ${pct(good / n)}`);
    // Rows the judge skipped are out of the numbers above, which flatters it if it skips the hard ones.
    const silent = all.filter((r) => r.a && !r.b), lost = silent.filter((r) => r.a === 'FAIL').length;
    if (silent.length) {
      list('judge gave no verdict, left out above', silent.map((r) => r.id));
      if (lost) console.log(`  ${lost} of those are real failures; counting them as missed, it caught ${caught}/${bad + lost}, ${pct(caught / (bad + lost))}`);
    }
    const unlabeled = all.filter((r) => !r.a).length;
    if (unlabeled) console.log(`${unlabeled} row(s) left out: no human PASS/FAIL`);
    list('missed failures', missed);
    list('false alarms', alarms);
    if (Math.min(bad, good) < 30) console.log(`note: only ${bad} FAIL and ${good} PASS labels; aim for 30 to 50 of each in this split`);
    if (flags.flagged.length) {
      const m = flags.flagged[0].match(/^(\d+)\/(\d+)$/), k = Number(m?.[1]), N = Number(m?.[2]);
      if (!m || !N || k > N) die(`--flagged wants failures/total from unlabeled traces, such as 40/500; got "${flags.flagged[0]}"`);
      const J = (caught + 1) / (bad + 2) + (cleared + 1) / (good + 2) - 1;
      if (catches + clears <= 1 || J <= 0) die('this judge is no better than chance, so its production rate cannot be corrected');
      const { point, ci } = correctedRate(k / N, N, catches, bad, clears, good);
      console.log(`production: judge flagged ${pct(k / N)}; corrected failure rate ${pct(point)} (95% interval ${range(ci)})`);
      if (k) console.log(`of the traces it flagged, about ${pct(clip(catches * point / (k / N)))} are real failures at that rate`);
      if (k / N <= 1 - clears) console.log('note: it flags no more than its own false alarms would explain; label a random sample by hand instead');
      if (silent.length) {
        const good2 = good + silent.length - lost, alt = correctedRate(k / N, N, caught / (bad + lost), bad + lost, 1 - alarms.length / good2, good2);
        const usable = caught / (bad + lost) > alarms.length / good2;
        console.log(`  that leaves out traces with no verdict. If production counts them as not flagged: ${usable ? `${pct(alt.point)} (${range(alt.ci)})` : "can't be corrected"}`);
      }
      if (J < 0.5) console.log('note: weak judge, so the corrected number is unstable');
    }
  }
} else if (cmd === 'compare') {
  need(2, 'compare before.csv after.csv');
  const [A, B] = args.map(load);
  const setA = new Set(A.rows.map((r) => r.id)), setB = new Set(B.rows.map((r) => r.id));
  const onlyA = [...setA].filter((x) => !setB.has(x)), onlyB = [...setB].filter((x) => !setA.has(x));
  if (onlyA.length || onlyB.length) die(`the two runs must cover the same cases. Only in before: ${onlyA.join(', ') || 'none'}. Only in after: ${onlyB.join(', ') || 'none'}`);
  const names = modes(A), missing = names.filter((m) => !B.cols.includes(m));
  if (!names.length) die(`${A.path}: no PASS/FAIL columns found`);
  if (missing.length) die(`${B.path}: missing column(s) ${missing.join(', ')}`);
  for (const name of names) {
    const a = byCase(A, name), b = byCase(B, name);
    for (const [id, c] of a) if (c.trials !== b.get(id).trials) die(`case ${id} has ${c.trials} trial(s) before and ${b.get(id).trials} after; use the same number`);
    const done = [...a.keys()].filter((id) => a.get(id).all && b.get(id).all);
    const flip = (x, y) => done.filter((id) => a.get(id).all === x && b.get(id).all === y);
    const fixed = flip('FAIL', 'PASS'), broken = flip('PASS', 'FAIL'), fails = (m) => done.filter((id) => m.get(id).all === 'FAIL').length;
    const flips = fixed.length + broken.length, p = mcnemar(fixed.length, broken.length);
    console.log(`${name}: failures ${fails(a)} -> ${fails(b)} of ${done.length}${done.length < a.size ? ` (${a.size - done.length} without a verdict left out)` : ''}`);
    console.log(`  fixed (${fixed.length}): ${fixed.join(', ') || 'none'}`);
    console.log(`  broken (${broken.length}): ${broken.join(', ') || 'none'}`);
    console.log(`  exact McNemar p = ${p.toFixed(3)}: ${!flips ? 'nothing changed' : p < 0.05 ? 'unlikely to be chance' : `could be chance${flips < 6 ? ' (fewer than 6 flipped cases can never reach 0.05)' : ''}`}`);
  }
  if (names.length > 1) console.log('note: judge the change on the mode you targeted; the others are regression checks, and one in 20 looks significant by luck');
} else die('usage: eval-stats.mjs rates|agree|judge|compare ... (see the header of this file)');
