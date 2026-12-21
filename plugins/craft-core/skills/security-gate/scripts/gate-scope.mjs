#!/usr/bin/env node
// Scope a branch for the security gate: base and head, changed files sorted into the concerns that
// need a review pass, and a secret scan of every added line (committed, uncommitted and untracked).
// The model reads this output and plans the review; it doesn't rediscover these commands each time.
// Usage: node gate-scope.mjs [base]
// Exit: 0 nothing found, 1 secrets found or secret files tracked, 2 can't scope (not a repo, no base).
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, statSync } from 'node:fs';

const MAX_BYTES = 2 * 1024 * 1024; // skip huge or binary-ish untracked files in the secret scan

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const tryGit = (...a) => { try { return git(...a).trim(); } catch { return ''; } };

const root = tryGit('rev-parse', '--show-toplevel');
if (!root) { console.error('not a git repository: the gate needs a diff to scope'); process.exit(2); }
process.chdir(root);
const arg = process.argv[2];
const baseRef = arg || ['origin/HEAD', 'origin/main', 'main', 'origin/master', 'master'].find((b) => tryGit('rev-parse', '--verify', '--quiet', b));
const base = baseRef && tryGit('merge-base', 'HEAD', baseRef);
if (!base) { console.error(`can't find a base to compare with (tried ${baseRef || 'origin/HEAD, main, master'}). Pass one: node gate-scope.mjs <base>`); process.exit(2); }
const head = tryGit('rev-parse', 'HEAD');
const dirty = tryGit('status', '--porcelain') !== '';

// Files changed since the base, including uncommitted and untracked ones.
const changed = new Map(); // path -> status letter
for (const line of tryGit('diff', '--name-status', '-M', base).split('\n').filter(Boolean)) {
  const [st, a, b] = line.split('\t');
  changed.set(st[0] === 'R' || st[0] === 'C' ? b : a, st[0]);
}
const untracked = tryGit('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
for (const p of untracked) changed.set(p, '?');

// Which review pass each file needs. One concern per pass: a reviewer with one job digs deeper.
const DOCS = /\.(md|mdx|txt|rst|adoc)$|(^|\/)(LICENSE|CHANGELOG|AUTHORS)[^/]*$|\.(png|jpe?g|gif|svg|webp|ico)$/i;
const CONCERNS = [
  ['secrets', 'secrets and config', /(^|\/)\.env(\.|$)|\.(pem|key|p12|pfx|jks)$|(secret|credential|config|settings)[^/]*\.(json|ya?ml|toml|ini|env)$/i],
  ['authz', 'authentication and authorization', /(auth|login|logout|session|oauth|oidc|saml|jwt|token|passw|permission|rbac|acl|role|policy|guard|middleware|admin)/i],
  ['injection', 'input reaching a query, shell, path, template, redirect or URL', /(route|controller|handler|api|endpoint|resolver|view|webhook|upload|import|export|query|sql|db|search|render|template|redirect|proxy|fetch|http|graphql|cli|command|exec|shell)/i],
  ['crypto', 'crypto and randomness', /(crypt|cipher|hash|hmac|sign|random|nonce|salt|kdf|tls|ssl|cert)/i],
  ['deps', 'dependencies', /(^|\/)(package(-lock)?\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|\.npmrc|bun\.lockb?|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|uv\.lock|Pipfile(\.lock)?|go\.(mod|sum)|Cargo\.(toml|lock)|Gemfile(\.lock)?|composer\.(json|lock)|pom\.xml|build\.gradle(\.kts)?)$/],
  ['infra', 'CI, containers and infrastructure', /(^|\/)\.github\/workflows\/|(^|\/)\.gitlab-ci\.yml$|(^|\/)Dockerfile[^/]*$|(^|\/)docker-compose[^/]*\.ya?ml$|\.tf$|(^|\/)(k8s|helm|deploy|infra)\//i],
];
const isCode = (p) => !DOCS.test(p) && !CONCERNS.find(([k]) => k === 'deps')[2].test(p);
const passes = new Map(CONCERNS.map(([k, label]) => [k, { label, files: [] }]));
for (const p of changed.keys()) {
  // Docs and images only matter for secrets (a key pasted into a README); "docs/api.md" isn't code.
  for (const [k, , re] of CONCERNS) if (re.test(p) && (k === 'secrets' || !DOCS.test(p))) passes.get(k).files.push(p);
  // Any code change can carry injection, even in a file whose name says nothing.
  if (isCode(p) && !passes.get('injection').files.includes(p) && changed.get(p) !== 'D') passes.get('injection').files.push(p);
}

// Secret scan over added lines only: a key that was already there is a finding for another day.
const SECRETS = [
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['OpenAI-style key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/],
  ['Stripe live key', /\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ['Slack token', /\bxox[bpas]-[A-Za-z0-9-]{10,}/],
  ['hard-coded credential', /\b(?:password|passwd|secret|api[_-]?key|token)\b["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i],
];
// Placeholders only excuse the generic credential pattern. A real key format (AKIA..., ghp_...) is
// flagged even when it looks like an example: a diff can't prove a key isn't live.
const PLACEHOLDER = /example|placeholder|changeme|your[_-]|xxxx|\*\*\*\*|<[^>]+>|\$\{|process\.env|os\.environ/i;
const mask = (s) => `${s.slice(0, 4)}…(${s.length} chars)`;
const hits = [];
const scan = (file, lineNo, text) => {
  for (const [kind, re] of SECRETS) {
    const m = text.match(re);
    if (m && !(kind === 'hard-coded credential' && PLACEHOLDER.test(m[0]))) { hits.push(`${file}:${lineNo}  ${kind}  ${mask(m[0])}`); break; }
  }
};
let file = null, lineNo = 0;
for (const l of tryGit('diff', '-U0', '--no-color', '--no-ext-diff', base).split('\n')) {
  if (l.startsWith('+++ ')) { file = l.slice(4).replace(/^b\//, ''); continue; }
  const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
  if (h) { lineNo = Number(h[1]); continue; }
  if (l.startsWith('+') && file) { scan(file, lineNo, l.slice(1)); lineNo++; }
}
for (const p of untracked) {
  if (!existsSync(p) || statSync(p).size > MAX_BYTES) continue;
  readFileSync(p, 'utf8').split('\n').forEach((t, i) => scan(p, i + 1, t));
}
const SAMPLE = /\.(example|sample|template|dist)$|\.env\.(example|sample|template)$/i;
const trackedSecretFiles = tryGit('ls-files').split('\n').filter((p) => /(^|\/)\.env(\.|$)|\.(pem|key|p12|pfx|jks)$/i.test(p) && !SAMPLE.test(p));

// Report. Deterministic order, short lines: the model reads this, then plans the passes.
const short = head.slice(0, 12);
console.log(`base ${base}${baseRef ? ` (${baseRef})` : ''}`);
console.log(`head ${head}  report: .claude/security-gate/${short}.md`);
console.log(`working tree: ${dirty ? 'DIRTY, the verdict covers committed code only' : 'clean'}`);
console.log(`changed: ${changed.size} file(s)`);
const run = [...passes].filter(([, v]) => v.files.length);
console.log(`\nreview passes (${run.length}):`);
for (const [k, v] of run) console.log(`  ${k.padEnd(9)} ${v.label}: ${v.files.sort().join(', ')}`);
const skipped = [...passes].filter(([, v]) => !v.files.length).map(([k]) => k);
if (skipped.length) console.log(`  skipped: ${skipped.join(', ')} (no matching files)`);
console.log(`\nsecrets in added lines: ${hits.length ? '' : 'none found'}`);
for (const h of hits) console.log(`  ${h}`);
if (trackedSecretFiles.length) console.log(`tracked secret files: ${trackedSecretFiles.join(', ')}`);
const gitleaks = (() => { try { execFileSync('gitleaks', ['version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
console.log(`\ngitleaks: ${gitleaks ? `installed, also run: gitleaks detect --log-opts="${base}..HEAD" --no-banner` : 'not installed, the regex scan above is all that ran'}`);
process.exit(hits.length || trackedSecretFiles.length ? 1 : 0);
