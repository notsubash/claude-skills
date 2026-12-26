# Changelog

What changed for people who use `skills`. Newest first. Each version is a git tag (`v1.0.0`) and a [GitHub release](https://github.com/notsubash/claude-skills/releases); `skills self-update` installs the latest one.

## [Unreleased]

## [1.0.3] - 2026-12-26

### Added

- **Codex and Cursor.** `skills add <name> --for codex` or `--for cursor` installs my own plugins there, for every project on the machine; `skills remove <name> --for ...` undoes it. Bundles install the plugins of mine in them and name the third-party ones they leave out. The push and test guards run in both, within what each allows: Codex hooks can't ask first (set `CRAFT_TEST_GUARD=enforce` to block), and the Cursor test guard covers shell commands, not file edits. See [Codex and Cursor](README.md#codex-and-cursor).
- **ai-evals** (craft-core): evaluate an LLM feature, RAG pipeline or agent. Read real outputs, name and count the failure modes, write a pass/fail rubric, pick the cheapest check that works, check LLM judges against human labels, and compare versions case by case. References cover error analysis, judge prompts, kinds of task, RAG and agents, safety and red-teaming, the eval harness and model changes, CI and production, and sources. `make-review.mjs` turns traces into one offline page for labeling by keyboard. `eval-stats.mjs` computes pass rates with intervals and CI gates, reviewer agreement (Cohen's kappa), judge accuracy with a corrected production failure rate, and an exact before/after test.
- **architecture-decisions** (craft-core): size a decision as a one-way or two-way door, name at most three measurable drivers, compare options including keeping what exists, spike the riskiest unknown, then write a one-page ADR with a confirmation check and revisit triggers. Also design docs, superseding and ADR review. `check-adrs.mjs` validates an ADR folder (numbering, status, supersede links, links, index).
- **test-integrity** (craft-core): tests that would catch a real bug (public behavior, real dependencies, independent expected values, a failing test before each fix, proof each test can fail). Failing tests get fixed in the code, never by skipping, loosening or special-casing the test. `check-test-diff.mjs` checks a branch for weakened tests and for code that special-cases test inputs.
- **Test guard hook** (craft-core): before an edit or command that weakens tests (skip, `.only`, a deleted test or assertion, excluded tests or a lowered coverage threshold in config, a masked exit code, `--no-verify`), Claude asks you first. `CRAFT_TEST_GUARD=enforce` blocks instead, `warn` only tells Claude, `off` turns it off.
- **incident-response** (ops): declare, set severity, assign roles, mitigate first, post status updates on a cadence, hand off, then write a blameless postmortem. `check-postmortem.mjs` validates it.
- **context7** (third-party, Upstash, MIT): current, version-specific library docs through Context7's hosted MCP server, plus the `context7-mcp` skill that tells Claude when to use it. `skills add context7 --global`, then sign in once with `/mcp`. Your library name and question go to mcp.context7.com.
- **i-have-adhd** (third-party, Ayoub Ghriss, MIT), now part of `core`: ADHD mode. Replies lead with the next action, number the steps, restate where you are each turn, save tangents for the end and give time estimates in minutes. `/i-have-adhd` turns it on for a session and "stop adhd mode" ends it.
- **`skills adhd on|off`**: keeps ADHD mode on in every session on this machine, wherever i-have-adhd is enabled. It's per machine, so teammates who get `core` from a shared repo stay on demand. The picker asks once when it installs i-have-adhd, and `skills doctor` shows which mode is set.
- **caveman** (third-party, Julius Brussee, Apache-2.0), a subset: `/caveman`, `/ultracave`, `/megacave` and `/caveman-help`. Upstream's hooks are left out, so it never switches itself on: it's off until you type `/caveman`, and `stop caveman` ends it.
- **[docs/playbook.md](docs/playbook.md)**: which skill to use when, with what to type, for a new project, joining an existing repo, an LLM feature, an incident, a refactor, shipping, and long sessions.
- Manim-based task evals for figure-check and human-voice.
- `SECURITY.md` and issue forms for skill misfires, CLI bugs and third-party plugins.

### Removed

- **oss-portfolio** (oss). `skills add oss` now installs oss-contribute only.

### Changed

- **security-gate reviews one concern per reviewer.** A new `gate-scope.mjs` script scopes the branch (base, head, dirty tree), picks the review passes the changed files need (authz, injection, crypto, infra, secrets), and scans every added line for secrets. Each pass runs as its own fresh subagent and returns findings and ruled-out concerns; a dismissal needs code proof, the same as a finding. The report has a "Ruled out" section.
- **senior-pr checks the scope** before writing commits: changes outside the request (refactors, renames, dependency bumps, deleted or loosened tests) are listed and the user decides whether to split, keep or revert them. New task eval `senior-pr-task-2`.
- **project-docs offers a project `verify` skill**, which Claude Code runs before each commit, as soon as checking a change takes more than one command.
- **maintenance-routine's monthly check** now covers docs that drifted from the code and review comments that keep repeating, which become a test, lint rule or one line of guidance.
- **Skill descriptions lead with the trigger and are 43% shorter** (8.2k to 4.7k characters across the own skills). Each now starts with "Use when", then one clause on what it produces, then its "Not for" boundary; the workflow summary lives in the body. Descriptions load into every session, and Claude Code drops them once the skill list passes about 1% of the context window. CI now requires the "Use when" start and at most 350 characters.
- **The deepen hook is off by default.** Set `CRAFT_DEEPEN=on` to have it rewrite the first prompt of each session. `/craft-core:deepen` still works on demand. Newer models read intent well, and rewriting every first prompt tended to make tasks bigger rather than better.
- **craft-core adds deny rules** for actions you can't take back: reading `.env` files, `git reset --hard`, `git checkout --`, `git stash drop`, `git clean`, `git restore`, and merging PRs with `gh`. `skills remove craft-core` takes them out; `--no-safeguards` skips them. `skills doctor` flags an existing install that doesn't have them yet.
- **ask rules from safeguards stay out of shared settings.** In the shared scope, playwright-cli's ask rules go into `.claude/settings.local.json`, because a committed ask rule leaves cloud sessions waiting for an answer.
- **project-docs** turns each non-negotiable it can't take back into a deny rule, hook or CI check (proposed, written only with your OK), asks for a reason on every CLAUDE.md rule, and leaves out capital-letter emphasis, code tours and step-by-step procedures.
- **security-gate** hands the code-path review to a fresh subagent, so the session that wrote the code doesn't clear it. The report says who reviewed.
- **Playbook**: a one-time permissions setup for auto mode, and `/verify` before calling a feature done.

- **All own skills trimmed and de-conflicted.** Shorter descriptions (they load into every session), with "Not for" boundaries so each request has one owner: flaky tests → test-integrity, live outages and rollbacks → incident-response, build vs buy → architecture-decisions, PRODUCT.md → project-docs, local dev errors and one-component UI fixes → no skill. Removed duplicated principles and anti-pattern lists, the CLAUDE.md "Current state" line (it contradicted "nothing that changes weekly"), and a hard-coded Windows assumption.
- **Skills stay in scope.** dep-upgrade, observability and release do the part you asked for and suggest the rest instead of reconfiguring the project; test-integrity and architecture-decisions don't add new test infrastructure or CI checks unasked.
- **bug-triage** no longer quarantines flaky tests on its own (that contradicted test-integrity and the test guard).
- **Push guard** in the default `warn` mode only speaks when the branch touches sensitive files. `enforce` still checks every push.

- project-docs sets up the ADR folder and index, and hands each decision's content to architecture-decisions.
- GitHub Actions are pinned to commit SHAs and kept current by Dependabot with a 7-day cooldown. CI fails on an unpinned action.

## [1.0.2] - 2026-11-21

### Fixed

- `skills self-update` failed with `Permission denied (publickey)`, or hung, for anyone without a GitHub ssh key: npm fetched the release tag over ssh. It now installs `github:notsubash/claude-skills#semver:<version>`, which goes over https.
- On 1.0.0 or 1.0.1? Update once by hand: `npm i -g github:notsubash/claude-skills#semver:x`. `skills self-update` works from then on.

## [1.0.1] - 2026-11-20

### Fixed

- `skills self-update` and the daily update check no longer fail with "GitHub answered 403" on shared networks. They used GitHub's API, which allows 60 requests an hour per IP address; they now read the release page, which has no such cap.

## [1.0.0] - 2026-11-20

The first release.

### The `skills` CLI

- `skills` on its own walks you through it: pick a scenario, pick where the skills live, check the plugins you want.
- Three scopes: **shared** with the repo (`.claude/settings.json`), **just me** (`--local`, git-ignored) or **everywhere** (`--global`).
- `skills use <scenario>`, `skills add <name>`, `skills remove <name>`, `skills list`, `skills info`, `skills doctor`, `skills sync`, `skills update`.
- `skills new-skill` scaffolds a skill with seven eval cases. `skills vet` scans a third-party skill before you pin it.
- Third-party plugins are pinned to reviewed commits, and `skills add` applies the safeguards from each review. impeccable needs an explicit opt-in.
- Works the same in PowerShell, cmd, bash, zsh and fish on Windows, macOS and Linux.

### Tab completion

- Completes commands, plugin, skill and scenario names, and each command's flags, in bash, zsh, fish and PowerShell.
- Sets itself up the first time you run `skills` in an interactive shell. `skills completion uninstall` turns it off for good.
- bash: also works in login shells that don't read `~/.bashrc` (macOS Terminal, VS Code on macOS, ssh), and in Git Bash when `$HOME` isn't your Windows profile folder.

### Staying current

- `skills --version` prints the version you're on.
- Once a day, `skills` checks for a newer release and prints one line when there is one: `update available: 1.0.0 → 1.1.0 · skills self-update`. It stays quiet in CI, when output is piped, and with `SKILLS_NO_UPDATE_CHECK=1`.
- `skills self-update` installs the latest release tag, not whatever is on `main`, shows `old → new`, and rewrites the tab-completion hook for every shell that has one.

### Skills

- Own bundles: **core**, **craft-core** (senior PRs, security gate, project docs, product lens, deepen), **craft-web**, **web**, **security**, **oss**, **writing** and **ops**.
- Pinned third-party plugins: superpowers, matt-eng, ponytail, security-guidance, security-audit, skill-creator, playwright-cli, impeccable, stageshow, charles-design and emil-design-eng.

[1.0.3]: https://github.com/notsubash/claude-skills/releases/tag/v1.0.3
[1.0.2]: https://github.com/notsubash/claude-skills/releases/tag/v1.0.2
[1.0.1]: https://github.com/notsubash/claude-skills/releases/tag/v1.0.1
[1.0.0]: https://github.com/notsubash/claude-skills/releases/tag/v1.0.0
