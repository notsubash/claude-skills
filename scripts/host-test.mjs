#!/usr/bin/env node
// Codex and Cursor support, without either installed: `skills add --for cursor` into a throwaway
// folder, and the hooks fed the JSON each host sends.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { comparePatch } from '../plugins/craft-core/hooks/test-rules.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = join(REPO, 'plugins', 'craft-core');
let failed = 0, passed = 0;
const check = (name, ok, got) => { if (ok) passed++; else { failed++; console.error(`FAIL ${name}\n     ${JSON.stringify(got)}`); } };
const tmp = mkdtempSync(join(tmpdir(), 'craft-hosts-'));

// The CLI, Cursor side
const skills = (...args) => { const r = spawnSync(process.execPath, [join(REPO, 'cli', 'skills.mjs'), ...args], { encoding: 'utf8', cwd: tmp, env: { ...process.env, CRAFT_CURSOR_DIR: tmp, CLAUDE_CONFIG_DIR: join(tmp, 'claude') } }); return { code: r.status, out: r.stdout + r.stderr }; };
const at = (...p) => join(tmp, 'plugins', 'local', ...p);
let r = skills('add', 'core', '--for', 'cursor');
check('a bundle installs the own plugins in it', r.code === 0 && existsSync(at('craft-core', '.cursor-plugin', 'plugin.json')) && existsSync(at('ops', 'skills', 'release', 'SKILL.md')), r);
check('and names the ones it leaves out', /not available for Cursor: .*superpowers/.test(r.out), r);
check('evals are not copied, the ai-evals skill is', !existsSync(at('craft-core', 'evals')) && existsSync(at('craft-core', 'skills', 'ai-evals', 'SKILL.md')));
writeFileSync(at('craft-core', 'stale.txt'), '');
r = skills('add', 'craft-core', '--for', 'cursor');
check('adding again replaces the old copy', r.code === 0 && !existsSync(at('craft-core', 'stale.txt')), r);
check('no duplicate warning by default', !/also enabled/.test(r.out), r);
mkdirSync(join(tmp, 'claude')); writeFileSync(join(tmp, 'claude', 'settings.json'), JSON.stringify({ enabledPlugins: { 'craft-core@craft': true } }));
r = skills('add', 'core', '--for', 'cursor');
check('warns when Claude Code already gives Cursor the plugin', r.code === 0 && /craft-core is also enabled in Claude Code/.test(r.out), r);
r = skills('remove', 'core', '--for', 'cursor');
check('remove takes them out', r.code === 0 && !existsSync(at('craft-core')) && !existsSync(at('ops')), r);
mkdirSync(at('oss'), { recursive: true }); writeFileSync(at('oss', 'mine.txt'), '');
check('someone else\'s folder is never replaced', skills('add', 'oss', '--for', 'cursor').code === 1 && existsSync(at('oss', 'mine.txt')));
check('or removed', skills('remove', 'oss', '--for', 'cursor').code === 1 && existsSync(at('oss', 'mine.txt')));
check('unknown host fails', skills('add', 'oss', '--for', 'vim').code === 1);
check('project scope is refused', skills('add', 'oss', '--for', 'codex', '--local').code === 1);

// Hook files point at scripts that exist
for (const [host, re] of [['codex', /\$\{PLUGIN_ROOT\}\/(hooks\/[\w-]+\.mjs)/g], ['cursor', /\.\/(hooks\/[\w-]+\.mjs)/g]]) {
  const files = [...readFileSync(join(CORE, 'hooks', `${host}.json`), 'utf8').matchAll(re)].map((m) => m[1]);
  check(`${host}.json scripts exist`, files.length > 0 && files.every((f) => existsSync(join(CORE, f))), files);
}

const hook = (file, input, args = [], env = {}) => {
  const e = { ...process.env, ...env };
  for (const k of ['CRAFT_TEST_GUARD', 'CRAFT_SECURITY_GATE']) if (!(k in env)) delete e[k];
  const out = spawnSync(process.execPath, [join(CORE, 'hooks', file), ...args], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', env: e }).stdout;
  return out ? JSON.parse(out) : null;
};

// Codex: edits arrive as one patch, and hooks can't ask
const patch = (body) => `*** Begin Patch\n${body}\n*** End Patch\n`;
const skip = patch("*** Update File: src/a.ts\n@@\n-a\n+b\n*** Update File: src/a.test.ts\n@@\n-it('a', () => expect(1).toBe(1))\n+it.skip('a', () => expect(1).toBe(1))");
const kinds = (p) => comparePatch(p).map((f) => `${f.kind}:${f.level}`).join();
check('patch: skip in the second file', kinds(skip) === 'skip:weaken', kinds(skip));
check('patch: deleted test', kinds(patch('*** Delete File: tests/test_a.py')) === 'delete:weaken');
check('patch: test moved out of the tree', kinds(patch('*** Update File: tests/test_a.py\n*** Move to: scratch.py')) === 'rename:weaken');
check('patch: a new test file and a source edit are fine', kinds(patch("*** Add File: src/b.test.ts\n+it('b', () => expect(1).toBe(1))\n*** Update File: src/b.ts\n@@\n-x\n+y")) === '');
check('patch: context lines count on both sides', kinds(patch("*** Update File: src/a.test.ts\n@@ describe\n it('a', () => expect(1).toBe(1))\n+it('b', () => expect(2).toBe(2))")) === '');
let o = hook('test-guard.mjs', { tool_name: 'apply_patch', tool_input: { command: skip } }, ['codex']);
check('codex: ask becomes an instruction, never an unsupported "ask"', !o.hookSpecificOutput.permissionDecision && /keep it or revert it/.test(o.hookSpecificOutput.additionalContext), o);
o = hook('test-guard.mjs', { tool_name: 'apply_patch', tool_input: { command: skip } }, ['codex'], { CRAFT_TEST_GUARD: 'enforce' });
check('codex: enforce denies', o.hookSpecificOutput.permissionDecision === 'deny', o);

// Cursor: always valid JSON, because it blocks the command otherwise
const cursor = (command, env) => hook('cursor-shell.mjs', { command, cwd: tmp }, [], env);
check('cursor: plain command allowed', cursor('ls').permission === 'allow');
o = cursor('npm test || true');
check('cursor: masked test run asks', o.permission === 'ask' && /exit code/.test(o.user_message), o);
check('cursor: enforce denies', cursor('npm test || true', { CRAFT_TEST_GUARD: 'enforce' }).permission === 'deny');
check('cursor: off allows', cursor('npm test || true', { CRAFT_TEST_GUARD: 'off' }).permission === 'allow');
check('cursor: bad input fails open with valid JSON', hook('cursor-shell.mjs', 'not json')?.permission === 'allow');
const repo = join(tmp, 'repo'); mkdirSync(repo);
const g = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { cwd: repo });
g('init', '-q', '-b', 'main'); g('commit', '-qm', 'i', '--allow-empty'); g('switch', '-qc', 'feat');
writeFileSync(join(repo, 'package.json'), '{}'); g('add', '-A'); g('commit', '-qm', 'p');
o = hook('cursor-shell.mjs', { command: 'git push', cwd: repo });
check('cursor: push without a clearance asks', o.permission === 'ask' && /security clearance/.test(o.user_message), o);

rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error(`\n${failed} failed, ${passed} passed`); process.exit(1); }
console.log(`ok  ${passed} Codex and Cursor checks`);
