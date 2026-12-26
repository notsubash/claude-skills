---
name: security-gate
description: Use when the user asks for a security review, audit, check or clearance before shipping, when the push guard reports a missing or blocked clearance, or before shipping a diff that touches auth, secrets, input handling, dependencies or network code. Writes a CLEARED or BLOCKED report. Not for general code review.
---

# Security clearance gate

The gate answers one question for one commit: **is it safe to ship this diff?** Its output is a file other tools and people can check, not a chat message.

## 1. Scope

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/security-gate/scripts/gate-scope.mjs"   # or pass a base: ... gate-scope.mjs origin/develop
```

Outside Claude Code (Codex, Cursor), that path isn't filled in: run the same script from this skill's own `scripts/` folder.

It prints the base and head, whether the working tree is dirty (the verdict then covers committed code only; say so), which review passes the changed files need, and a secret scan of every added line. Exit 1 means secrets in added lines or a tracked `.env`/key file; exit 2 means it couldn't scope, and you never clear a diff you couldn't scope. With no git repo (a pasted diff), scope from the diff by hand: the same passes, the same secret patterns.

## 2. Checks, in order

Record each check's exact command and a summary of its output. **A check that couldn't run is not a pass.** List it under "Not checked".

1. **Secrets.** Take the script's findings. If it says gitleaks is installed, run the command it prints too. Treat every key-shaped value in the diff as live: tell the user to remove it, move it to a secret store and **rotate it**. You can't tell from a diff whether a key is a placeholder or a published example, so don't make rotation conditional. A key is a finding even if a later commit deletes it: it's in history.
2. **Dependencies.** Only when the `deps` pass is listed, or once per release. Use the stack's own tool: `npm audit --omit=dev --audit-level=high`, `pnpm audit --prod`, `pip-audit`, `cargo audit`, `govulncheck ./...`, `bundle audit`. New dependencies: check they're maintained, the name isn't a typosquat, and they have no install scripts you didn't expect.
3. **Code paths: one fresh reviewer per concern.** Run each pass the script lists (`authz`, `injection`, `crypto`, `infra`, and `secrets` for config files) as its own subagent with a fresh context. One concern per reviewer, because a reviewer asked to watch for everything goes shallow, and the session that wrote the code shares its assumptions. Give each one only the base and head shas, its files, and its concern:
   - **authz**: who can read or write which record; every path that reaches the data checks it.
   - **injection**: user input reaching a query, shell, file path, template, redirect, outbound URL or deserializer.
   - **crypto**: algorithms, key handling, randomness, TLS verification.
   - **infra**: CI permissions and triggers, container users, open ports, IAM and token scopes.
   - **secrets** (config files): debug flags, permissive CORS, logging of secrets or PII.

   Don't tell a reviewer what the change is for or why it's safe. Each returns two lists: **findings** and **ruled out**, both with file and line, and every ruled-out item needs the code that rules it out. If the `security-audit` skill (Cloudflare) is available, have reviewers use its attack classes; if not, Claude Code's `/security-review` is a fallback for a single pass. If you can't start subagents, run the passes yourself one at a time and say so in the report.
4. **Verify both lists.** The same bar applies both ways: a finding needs code that shows it's reachable, and a dismissal needs code that shows it isn't, across every caller. "Probably validated upstream" or "an unseen lock covers it" is not proof: check it, or keep the finding open. Drop a finding only when you can show it's wrong, and say why in the report.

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
Reviewed by: fresh subagent per pass | authoring session

## Findings
| Severity | Where | Issue | Evidence | Fix |
|---|---|---|---|---|

## Ruled out
| Pass | Concern | Why it's safe | Evidence (file:line) |
|---|---|---|---|

## Checks run
- <command> -> <result>

## Not checked
- <check> - <why>
```

Suggest adding `.claude/security-gate/` to `.gitignore` unless the team wants reports in history. Tell the user the verdict in one line and the path to the report. If you can't write the file (no git repo, no Write permission), give the whole report in chat instead, every section included: the ruled-out list is how the user knows what was actually checked. For BLOCKED, list the fixes in priority order and offer to make them, then run the gate again on the new commit.

## The push guard

The craft-core push guard checks for this report on `git push` and `gh pr create` when the diff touches sensitive files (auth, secrets, manifests and lockfiles, CI, infra), and warns if it's missing or BLOCKED.
