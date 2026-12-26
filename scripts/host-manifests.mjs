#!/usr/bin/env node
// Codex and Cursor manifests, generated from the Claude Code ones so the three can't drift.
//   node scripts/host-manifests.mjs           write them
//   node scripts/host-manifests.mjs --check   exit 1 if any is stale (ci-check runs this)
// Only the dependency-free own plugins are published there: neither host resolves plugin
// dependencies, so the bundles would install empty, and third-party reviews covered Claude Code only.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { portable } from '../cli/lib/hosts.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const json = (p) => JSON.parse(readFileSync(join(REPO, p), 'utf8'));
const { version } = json('package.json');
const market = json('.claude-plugin/marketplace.json');
const plugins = market.plugins.filter((p) => portable(REPO, p));
const title = (n) => n.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

// Output styles are a Claude Code feature.
const noStyle = (d) => d.replace(/, (plus the opt-in )?terse output style/, '');

const out = {};
for (const p of plugins) {
  const dir = p.source.replace(/^\.\//, '');
  const { name, description, author, repository, license, keywords } = json(`${dir}/.claude-plugin/plugin.json`);
  // An explicit hooks path stops a host from picking up hooks/hooks.json, which is in Claude Code's format.
  const hooks = (host) => (existsSync(join(REPO, dir, 'hooks', `${host}.json`)) ? { hooks: `./hooks/${host}.json` } : {});
  const base = { name, version, description: noStyle(description), author, repository, license, keywords, skills: './skills/' };
  out[`${dir}/.codex-plugin/plugin.json`] = {
    ...base, ...hooks('codex'),
    interface: { displayName: title(name), shortDescription: noStyle(p.description), developerName: author.name, category: 'Productivity', websiteURL: repository },
  };
  out[`${dir}/.cursor-plugin/plugin.json`] = { ...base, ...hooks('cursor') };
}
out['.agents/plugins/marketplace.json'] = {
  name: market.name,
  interface: { displayName: title(market.name) },
  plugins: plugins.map((p) => ({
    name: p.name,
    source: { source: 'local', path: p.source },
    policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
    category: 'Productivity',
  })),
};
out['.cursor-plugin/marketplace.json'] = {
  name: market.name,
  owner: { name: market.owner.name },
  metadata: { description: 'Personal agent skills: PRs, security, decisions, tests, AI evals, ops, UI and writing.', version },
  plugins: plugins.map((p) => ({ name: p.name, source: p.source.replace(/^\.\//, ''), description: noStyle(p.description) })),
};

const check = process.argv.includes('--check');
const stale = [];
for (const [path, value] of Object.entries(out)) {
  const text = JSON.stringify(value, null, 2) + '\n';
  const file = join(REPO, path);
  if (existsSync(file) && readFileSync(file, 'utf8').replace(/\r\n/g, '\n') === text) continue;
  stale.push(path);
  if (!check) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); }
}
if (check && stale.length) { console.error(`stale: ${stale.join(', ')}. Run node scripts/host-manifests.mjs`); process.exit(1); }
console.log(check ? `ok  ${Object.keys(out).length} Codex and Cursor manifests match` : `${stale.length} written, ${Object.keys(out).length - stale.length} unchanged`);
