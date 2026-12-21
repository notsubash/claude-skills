---
name: security-gate
description: Security clearance for a branch before it ships - scans the diff for secrets, vulnerable dependencies and risky code paths, and writes a CLEARED or BLOCKED report with evidence to .claude/security-gate/. Use when the user asks for a security review, audit, check or clearance, when the push guard reports a missing or blocked clearance, or before shipping a diff that touches auth, secrets, input handling, dependencies or network code. Not for general code review.
---

# Security clearance gate

The gate answers one question for one commit: **is it safe to ship this diff?** Its output is a file other tools and people can check, not a chat message.

## 1. Scope

```bash
git fetch origin --quiet || true
BASE=$(git merge-base HEAD origin/HEAD 2>/dev/null || git merge-base HEAD main)
git diff --name-only "$BASE"...HEAD
git rev-parse HEAD
```

The gate covers `BASE...HEAD` plus uncommitted changes. If the working tree is dirty, say so: the verdict only holds for committed code.

## 2. Checks, in order

Run each check that applies. Record the exact command and a summary of its output. **A check that couldn't run is not a pass.** List it under "Not checked".

1. **Secrets.** Run `gitleaks detect --log-opts="$BASE..HEAD" --no-banner` if gitleaks is installed. Otherwise grep the diff for key-shaped strings (`AKIA[0-9A-Z]{16}`, `-----BEGIN .*PRIVATE KEY-----`, `sk-[A-Za-z0-9]{20,}`, `ghp_[A-Za-z0-9]{36}`, `xox[bp]-`, and `password|secret|token\s*[:=]\s*['"][^'"]{8,}`), and check that no `.env*`, `*.pem` or `*.key` file is tracked.
2. **Dependencies.** Only when a manifest or lockfile changed, or once per release. Use the stack's own tool: `npm audit --omit=dev --audit-level=high`, `pnpm audit --prod`, `pip-audit`, `cargo audit`, `govulncheck ./...`, `bundle audit`. New dependencies: check they're maintained, the name isn't a typosquat, and they have no install scripts you didn't expect.
3. **Code paths, by a fresh reviewer.** The session that wrote the code shouldn't be the one that clears it: it shares the author's assumptions. Hand this step to a subagent with a fresh context. Give it the base and head shas, the list of changed files, and this brief: read every changed file that handles authentication or sessions, authorization (who can read or write which record), user input reaching a query, shell, file path, template, redirect or outbound URL, deserialization, crypto, file uploads, CORS and CSP, webhooks, or secrets and config; for each, name the specific threat checked and what was found, with file and line. Don't tell it what the change is meant to do or why it's safe. If the `security-audit` skill (Cloudflare) is available, have the subagent use its attack classes. If not, have it run Claude Code's built-in `/security-review` on the branch. Then check each finding yourself against the code, and drop only ones you can show are wrong, saying why in the report. If you can't start a subagent, do the review yourself and say so under "Not checked".
4. **Config and infra.** Debug flags, permissive CORS, disabled TLS verification, new open ports, IAM or token scopes, and logging of secrets or PII.

## 3. Verdict

- **BLOCKED** if there's any confirmed critical or high finding, any secret in the diff, or a known-exploitable dependency on a reachable path.
- **CLEARED WITH NOTES** if there are only medium or low findings, each with an owner or a follow-up issue.
- **CLEARED** if nothing was found and every applicable check ran.

Never clear a diff you couldn't scope. Never downgrade a finding because a fix would be inconvenient.

## 4. Write the report

Write `.claude/security-gate/<short-sha>.md`, where `<short-sha>` is `git rev-parse --short=12 HEAD`:

```markdown
# Security gate: <short-sha>
Verdict: CLEARED | CLEARED WITH NOTES | BLOCKED
Commit: <full sha>    Base: <base sha>    Date: <ISO date>
Diff: <n> files, +<a>/-<d>
Code paths reviewed by: fresh subagent | authoring session

## Findings
| Severity | Where | Issue | Evidence | Fix |
|---|---|---|---|---|

## Checks run
- <command> -> <result>

## Not checked
- <check> - <why>
```

Suggest adding `.claude/security-gate/` to `.gitignore` unless the team wants reports in history. Tell the user the verdict in one line and the path to the report. For BLOCKED, list the fixes in priority order and offer to make them, then run the gate again on the new commit.

## The push guard

The craft-core push guard checks for this report on `git push` and `gh pr create` when the diff touches sensitive files (auth, secrets, manifests and lockfiles, CI, infra), and warns if it's missing or BLOCKED.
