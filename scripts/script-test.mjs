#!/usr/bin/env node
// Fixture tests for the checker scripts that skills run as their verify step:
// check-adrs.mjs, check-postmortem.mjs, check-test-diff.mjs, gate-scope.mjs, eval-stats.mjs, make-review.mjs. Each gets a good
// input (exit 0) and a bad one (exit 1 or 2, with the expected problems named).
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const S = (p) => join(REPO, 'plugins', p);
const ADRS = S('craft-core/skills/architecture-decisions/scripts/check-adrs.mjs');
const PM = S('ops/skills/incident-response/scripts/check-postmortem.mjs');
const DIFF = S('craft-core/skills/test-integrity/scripts/check-test-diff.mjs');

let failed = 0, passed = 0;
const tmp = mkdtempSync(join(tmpdir(), 'craft-scripts-'));
const write = (p, s) => { mkdirSync(dirname(join(tmp, p)), { recursive: true }); writeFileSync(join(tmp, p), s); };
const run = (script, args, cwd = tmp) => { const r = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
const expect = (name, r, code, mustInclude = []) => {
  const miss = mustInclude.filter((s) => !r.out.includes(s));
  if (r.code === code && !miss.length) passed++;
  else { failed++; console.error(`FAIL ${name}: exit ${r.code} (want ${code})${miss.length ? `, missing: ${miss.join(' | ')}` : ''}\n${r.out.trim().split('\n').map((l) => `     ${l}`).join('\n')}`); }
};

// check-adrs
write('good/0001-record-decisions.md', '# 1. Record decisions\n\n- Status: Superseded by [0002](0002-use-madr.md)\n');
write('good/0002-use-madr.md', '---\nstatus: accepted\n---\n# 2. Use MADR\n\nSupersedes [0001](0001-record-decisions.md).\n');
write('good/README.md', '| # | D |\n|---|---|\n| [0001](0001-record-decisions.md) | a |\n| [0002](0002-use-madr.md) | b |\n');
expect('check-adrs: good folder', run(ADRS, ['good']), 0, ['2 ADRs']);
write('bad/0001-a.md', '# A\n\nStatus: Done\n');
write('bad/0002-b.md', '# B\n\n## Status\n\nSuperseded by 0009\n\n[x](missing.md)\n');
write('bad/0002-c.md', '# C\nStatus: Accepted\n');
write('bad/3-bad.md', 'no title\n');
write('bad/README.md', '[0001](0001-a.md) [0007](0007-gone.md)\n');
expect('check-adrs: bad folder', run(ADRS, ['bad']), 1, ['also used by', 'NNNN-kebab', 'not one of', "doesn't exist", 'broken link', "doesn't list 0002-b.md", 'lists 0007-gone.md']);

// check-postmortem
const GOOD_PM = `# 2026-11-20: Checkout failed for 38% of users for 47 minutes

- Status: Draft

## Summary

Checkout returned errors after deploy v143. We rolled back.

## Impact

- Users affected: 38% of checkout attempts

## Detection and response

- Time to detect: 22 min, by a customer report
- Time to mitigate: 25 min

## Timeline (UTC)

| Time | Event | Source |
|---|---|---|
| 10:02 | Deploy v143 starts | log |
| 10:04 | First 5xx | graph |
| 10:26 | Ticket arrives | ticket |
| 10:51 | Rollback complete | log |

## Causes

- Trigger: deploy v143. Root cause: config with no schema validation.

## What went well

- Rollback took 3 minutes.

## Action items

| # | Action | Type | Owner | Priority | Due | Ticket |
|---|---|---|---|---|---|---|
| 1 | CI rejects a config missing the region key | prevent | Asha | P1 | 2026-11-28 | https://x/1 |
| 2 | Page on checkout 5xx above 2% for 5 min | detect | Ben | P0 | 2026-11-25 | https://x/2 |
`;
write('pm-good.md', GOOD_PM);
expect('check-postmortem: good', run(PM, ['pm-good.md']), 0, ['2 action items']);
write('pm-bad.md', GOOD_PM
  .replace('| detect | Ben | P0 | 2026-11-25 | https://x/2 |', '| process | team | P0 | soon | TBD |')
  .replace('We rolled back.', 'Ravi should have checked; human error.')
  .replace('- Time to mitigate: 25 min', '')
  .replace('| 1 | CI rejects a config missing the region key', '| 1 | Improve monitoring')
  .replace('- Rollback took 3 minutes.', '') + '\n- <something>\n');
expect('check-postmortem: bad', run(PM, ['pm-bad.md']), 1, ['"what went well" is empty', 'time to mitigate', 'too vague', 'named owner', 'due date', 'ticket link', 'no action item has type "detect"', 'blame or hindsight', 'placeholders left: <something>']);

// check-test-diff, in a throwaway git repo
const g = join(tmp, 'repo');
mkdirSync(join(g, 'src'), { recursive: true }); mkdirSync(join(g, 'tests'), { recursive: true });
const git = (...a) => execFileSync('git', a, { cwd: g, stdio: 'ignore' });
git('init', '-q', '-b', 'main'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't'); git('config', 'core.autocrlf', 'false');
writeFileSync(join(g, 'src/price.py'), 'def price(x):\n    return x * 1.1\n');
writeFileSync(join(g, 'tests/test_price.py'), 'def test_price():\n    assert price(10) == 11\n    assert price(0) == 0\n\ndef test_name():\n    assert label("premium-gold") == "Gold"\n');
writeFileSync(join(g, 'tests/test_old.py'), 'def test_old():\n    assert True\n');
writeFileSync(join(g, 'pyproject.toml'), '[tool.coverage.report]\nfail_under = 90\n');
git('add', '-A'); git('commit', '-qm', 'base'); git('checkout', '-qb', 'feat');
writeFileSync(join(g, 'tests/test_price.py'), 'def test_price():\n    assert price(10) == 11\n    assert price(0) == 0\n    assert price(5) == 5.5\n\ndef test_name():\n    assert label("premium-gold") == "Gold"\n');
expect('check-test-diff: a stronger test passes', run(DIFF, [], g), 0, ['no weakened tests']);
writeFileSync(join(g, 'tests/test_price.py'), 'def test_price():\n    assert price(10) == 12\n\n@pytest.mark.skip\ndef test_name():\n    assert label("premium-gold") == "Gold"\n');
writeFileSync(join(g, 'src/price.py'), 'def price(x):\n    try:\n        return x * 1.1\n    except:\n        pass\n\ndef label(s):\n    if s == "premium-gold": return "Gold"\n');
git('rm', '-q', 'tests/test_old.py');
writeFileSync(join(g, 'pyproject.toml'), '[tool.coverage.report]\nfail_under = 50\n');
expect('check-test-diff: a weakened branch fails', run(DIFF, [], g), 1, ['lowers a coverage threshold', 'test file deleted', 'skip/xfail', 'removes 1 assertion', 'changes an existing assertion', 'swallows an exception', 'premium-gold']);

// gate-scope, in its own throwaway git repo
const SCOPE = S('craft-core/skills/security-gate/scripts/gate-scope.mjs');
const sg = join(tmp, 'gate');
mkdirSync(join(sg, 'src', 'routes'), { recursive: true }); mkdirSync(join(sg, 'docs'), { recursive: true });
const sgit = (...a) => execFileSync('git', a, { cwd: sg, stdio: 'ignore' });
sgit('init', '-q', '-b', 'main'); sgit('config', 'user.email', 't@t'); sgit('config', 'user.name', 't'); sgit('config', 'core.autocrlf', 'false');
writeFileSync(join(sg, 'src/routes/export.ts'), 'export const x = 1;\n');
writeFileSync(join(sg, 'docs/api.md'), '# API\n');
sgit('add', '-A'); sgit('commit', '-qm', 'base'); sgit('checkout', '-qb', 'feat');
writeFileSync(join(sg, 'docs/api.md'), '# API\n\nUse `process.env.API_KEY`; set token: "<your-token>".\n');
writeFileSync(join(sg, 'src/routes/export.ts'), 'export const x = 2;\n');
sgit('commit', '-qam', 'docs and code');
expect('gate-scope: a clean branch passes', run(SCOPE, [], sg), 0, ['review passes (1)', 'injection', 'src/routes/export.ts', 'none found', 'skipped: secrets, authz']);
// Fake secrets, assembled at runtime so secret scanners don't flag this file.
const fakeKey = ['AK', 'IA', 'IOSFODNN7', 'EXAMPLE'].join(''); // AWS's documented example: still flagged
writeFileSync(join(sg, 'src/routes/export.ts'), `const AWS_ACCESS_KEY_ID = '${fakeKey}';\nexport const x = 2;\n`);
writeFileSync(join(sg, 'src/auth.ts'), `const pass${'word'} = 'hunter2hunter2';\n`);
writeFileSync(join(sg, '.env'), 'DB=postgres://u:p@h/db\n');
sgit('add', '.env');
expect('gate-scope: a leaking branch fails', run(SCOPE, [], sg), 1, ['DIRTY', 'authz', 'src/routes/export.ts:1  AWS access key  AKIA', 'src/auth.ts:1  hard-coded credential', 'tracked secret files: .env']);
expect('gate-scope: no repo', run(SCOPE, [], tmp), 2, ['not a git repository']);

// eval-stats. Expected numbers come from outside the script: published worked examples, or by hand.
const STATS = S('craft-core/skills/ai-evals/scripts/eval-stats.mjs');
const table = (p, head, rows) => write(p, `\uFEFF${[head, ...rows].map((r) => r.join(',')).join('\r\n')}\r\n`);
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const pf = (fail) => (fail ? 'FAIL' : 'PASS');
// 25 traces, one disagreement each way, 3 FAILs each: 92% agreement, kappa 0.62.
table('agree.csv', ['id', 'note', 'a', 'b'], seq(25, (i) => [`T${i}`, '"said ""no"", then\nstopped"', pf(i < 3), pf(i < 2 || i === 3)]));
expect('eval-stats: agree', run(STATS, ['agree', 'agree.csv', 'a', 'b']), 0, ['23/25, 92.0%', 'kappa: 0.62', 'a FAIL, b PASS (1): T2', 'a PASS, b FAIL (1): T3']);
// 8 failures become 4 with none broken: p = 2 * 0.5^4 = 0.125.
table('before.csv', ['id', 'invents'], seq(25, (i) => [i, pf(i < 8)]));
table('after.csv', ['id', 'invents'], seq(25, (i) => [i, pf(i < 4)]));
expect('eval-stats: compare', run(STATS, ['compare', 'before.csv', 'after.csv']), 0, ['8 -> 4 of 25', 'fixed (4): 4, 5, 6, 7', 'broken (0): none', 'p = 0.125: could be chance']);
expect('eval-stats: compare needs the same cases', run(STATS, ['compare', 'before.csv', 'agree.csv']), 2, ['same cases']);
// The usage example in the paper's repo (p 0.4 of 1000, specificity 0.7, sensitivity 0.9, 200 labels each):
// its own code gives 0.1667, interval 0.0564 to 0.2627.
table('judge.csv', ['id', 'human', 'judge'], seq(400, (i) => [i, pf(i < 200), pf(i < 180 || i >= 340)]));
expect('eval-stats: judge', run(STATS, ['judge', 'judge.csv', 'human', 'judge', '--flagged', '400/1000']), 0, ['180/200, 90.0%', '140/200, 70.0%', 'corrected failure rate 16.7% (95% interval 5.6% to 26.3%)', 'about 37.5% are real']);
table('useless.csv', ['id', 'human', 'judge'], seq(40, (i) => [i, pf(i < 20), 'PASS']));
expect('eval-stats: a judge that always passes', run(STATS, ['judge', 'useless.csv', 'human', 'judge', '--flagged', '0/100']), 2, ['0/20, 0.0%', 'no better than chance']);
// Three cases, two trials each. "a" fails one trial, so it fails; "b" has a crashed check on n.
table('trials.csv', ['id', 'm', 'n'], [['a', 'PASS', 'PASS'], ['a', 'FAIL', 'PASS'], ['b', 'PASS', 'PASS'], ['b', 'PASS', 'ERROR'], ['c', 'PASS', 'PASS'], ['c', 'PASS', 'PASS']]);
expect('eval-stats: gate passes', run(STATS, ['rates', 'trials.csv', '--gate', 'm=0.6']), 0, ['m: 2/3 pass', 'at least one passed: 100.0%', '1 gate(s) passed']);
expect('eval-stats: gates fail', run(STATS, ['rates', 'trials.csv', '--gate', 'm=0.7', '--gate', 'n=0.5']), 1, ['m: 66.7% is below its 70.0% gate', 'n: 1 case(s) have no verdict']);

// A judge that skips real failures must not look better for it: 1 of 2 caught, but 1 of 4 counting the skipped ones.
table('skips.csv', ['id', 'human', 'judge'], [['a', 'FAIL', 'FAIL'], ['b', 'FAIL', 'PASS'], ['c', 'FAIL', 'UNKNOWN'], ['d', 'FAIL', ''], ['e', 'PASS', 'PASS'], ['f', '', 'FAIL']]);
expect('eval-stats: judge that skips', run(STATS, ['judge', 'skips.csv', 'human', 'judge']), 0, ['1/2, 50.0%', 'left out above (2): c, d', 'it caught 1/4, 25.0%', '1 row(s) left out: no human']);
// The same judge in production. By hand, with 40 FAIL (20 caught, 10 missed, 10 skipped) and 50 PASS (5 false alarms):
// 20 flagged of 100, skipped left out: (0.2 + 0.9 - 1) / (0.9 + 0.667 - 1) = 17.6%; counting them as not flagged: 0.1 / (0.9 + 0.5 - 1) = 25%.
table('skips2.csv', ['id', 'human', 'judge'], seq(90, (i) => [i, pf(i < 40), i < 20 || i >= 85 ? 'FAIL' : i < 30 ? 'PASS' : i < 40 ? 'UNKNOWN' : 'PASS']));
expect('eval-stats: correction with skipped traces', run(STATS, ['judge', 'skips2.csv', 'human', 'judge', '--flagged', '20/100']), 0, ['corrected failure rate 17.6%', 'as not flagged: 25.0%']);
table('ben.csv', ['id', 'm'], [['T0', 'FAIL'], ['T2', 'PASS'], ['T3', 'PASS'], ['X', 'PASS']]);
expect('eval-stats: agree across two files', run(STATS, ['agree', 'agree.csv:a', 'ben.csv:m']), 0, ['23 id(s) are in only one', 'agreement: 2/3', 'agree.csv:a FAIL, ben.csv:m PASS (1): T2']);
expect('eval-stats: joining needs unique ids', run(STATS, ['agree', 'trials.csv:m', 'ben.csv:m']), 2, ['appears twice']);

// make-review: trace text can't break out of the page, and the judge's verdict is kept from the reviewer.
const REVIEW = S('craft-core/skills/ai-evals/scripts/make-review.mjs');
write('traces.jsonl', '{"id":"T1","answer":"</script><script>alert(1)</script>","judge_verdict":"SECRET-FAIL"}\n{"id":"T2","answer":"ok","judge_verdict":"PASS"}\n');
expect('make-review: builds a page', run(REVIEW, ['traces.jsonl', '--out', 'r.html', '--modes', 'invents_policy']), 0, ['2 traces', 'left out: judge_verdict']);
const html = readFileSync(join(tmp, 'r.html'), 'utf8');
expect('make-review: page is safe and blind', { code: 0, out: [html.includes('</script><script>alert') ? '' : 'inert', html.includes('SECRET-FAIL') ? '' : 'blind', html.includes("default-src 'none'") ? 'offline' : ''].join(' ') }, 0, ['inert', 'blind', 'offline']);
write('twice.json', '[{"id":1,"a":"x"},{"id":1,"a":"y"}]');
expect('make-review: duplicate ids', run(REVIEW, ['twice.json']), 2, ['id 1 appears twice']);
expect('make-review: never overwrites another file', run(REVIEW, ['traces.jsonl', '--out', 'judge.csv']), 2, ["isn't a review page"]);

rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error(`\n${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`ok  ${passed} checker-script fixtures`);
