// Installing into Codex and Cursor. Claude Code stays the main host: scopes, the lockfile, bundles
// and safeguards are built on its plugin system. The other two get the own plugins, user-wide.
import { readFileSync, cpSync, rmSync, mkdirSync, lstatSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';
import { dependencies } from './catalog.mjs';

export const HOSTS = ['claude', 'codex', 'cursor'];

// Own plugins with their own content. Bundles only exist through dependencies, which these hosts don't resolve.
export const portable = (repo, entry) => typeof entry.source === 'string' && !dependencies(repo, entry).length;

// Expand bundles into what can be installed; report the rest instead of dropping it silently.
export function expand(repo, market, names) {
  const yes = new Set(), no = new Set(), seen = new Set();
  const visit = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    const e = market.plugins.find((p) => p.name === name);
    if (portable(repo, e)) yes.add(name);
    else if (typeof e.source === 'string') dependencies(repo, e).forEach(visit);
    else no.add(name);
  };
  names.forEach(visit);
  return { install: [...yes], skipped: [...no] };
}

// Cursor has no install command. It loads plugins from this folder, and ignores symlinks that point outside it, so copy.
export const cursorDir = (name) => join(process.env.CRAFT_CURSOR_DIR || join(homedir(), '.cursor'), 'plugins', 'local', name);

function assertOurs(repo, name, dir) {
  if (!lstatSync(dir, { throwIfNoEntry: false })) return false;
  const manifest = join(dir, '.cursor-plugin', 'plugin.json');
  const mine = JSON.parse(readFileSync(join(repo, 'plugins', name, '.cursor-plugin', 'plugin.json'), 'utf8')).repository;
  let theirs;
  try { theirs = JSON.parse(readFileSync(manifest, 'utf8')).repository; } catch { /* not a plugin of ours */ }
  if (theirs !== mine) throw new Error(`${dir} exists and isn't from craft. Move it away, then try again.`);
  return true;
}
export function cursorAdd(repo, name) {
  const dir = cursorDir(name), src = join(repo, 'plugins', name);
  if (assertOurs(repo, name, dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
  cpSync(src, dir, { recursive: true, filter: (f) => !(basename(f) === 'evals' && f === join(src, 'evals')) });
  return dir;
}
export function cursorRemove(repo, name) {
  const dir = cursorDir(name);
  if (!assertOurs(repo, name, dir)) return false;
  rmSync(dir, { recursive: true });
  return true;
}
