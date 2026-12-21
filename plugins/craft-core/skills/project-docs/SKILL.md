---
name: project-docs
description: Use when starting a new repo's docs, or creating, trimming or restructuring CLAUDE.md, PRODUCT.md, a product brief, a decision log or an ADR folder. Interviews the user, then writes only the docs the project needs. Not for writing up one decision (architecture-decisions) or judging a feature (product-lens).
---

# Project docs

Docs exist so a fresh session, or a new teammate, makes the same decisions you would. Every line has to earn its place: a doc nobody reads goes stale and starts to mislead.

## 1. Look first

Read what already exists: `README*`, `CLAUDE.md`, `AGENTS.md`, `docs/`, `CONTRIBUTING.md`, the package manifest, the CI config and the last 20 commits. Don't duplicate what the code or tooling already records.

## 2. Interview

If the `grilling` skill is available, use it. Otherwise ask, a few questions at a time, and wait for the answers:

- **Problem and user.** Who is it for, what pain does it remove, and what one measurable signal shows it worked?
- **Non-goals.** What will it deliberately not do?
- **Constraints.** Deadline, budget, platforms, hosting, compliance.
- **Non-negotiables.** Rules a session must never break: security, data, scope, style.
- **Decisions already made.** Stack, hosting, data model, and why.
- **Commands.** Install, run, test, lint, deploy, and which ones cost money or touch production.

Push back on vague answers. "Fast" isn't a requirement; "p95 under 300 ms on the list endpoint" is. If the problem, user or success metric is still fuzzy, run `product-lens` first and write its result into `PRODUCT.md`.

## 3. Write only what's needed

| File | When | Contents |
|---|---|---|
| `CLAUDE.md` | Always | Under 100 lines: one-line purpose, a doc map, non-negotiables (each with the enforcement from step 5), the commands table, conventions (branches, commits, PRs). Only what Claude can't learn from the code. Link out instead of inlining. |
| `PRODUCT.md` | Anything user-facing | Problem, users, success metric, scope and non-goals, key flows, open questions. |
| `docs/decision-log.md` | Decisions you might revisit | A table: date, decision, why, alternatives, revisit-when, link. |
| `docs/adr/` | Decisions expensive to reverse | The folder and a `README.md` index. Each ADR's content comes from `architecture-decisions` if it's available. |
| `GLOSSARY.md` | A domain with its own words | Term, meaning, the code name it maps to. Use `domain-modeling` if it's available. |
| `docs/backlog.md` | Work deferred on purpose | Item, why deferred, the trigger to pick it up. |
| `.claude/skills/verify/SKILL.md` | Anything with a run or test command | How to check a change works the way a user would: exact install, start, test-data and check commands, from a fresh clone. Claude Code runs a project skill named `verify` before each commit. Suggest running `/verify` once to record the steps, then review them with the user. |

For a small script or prototype, `CLAUDE.md` alone is right. Say so instead of producing six files. The `verify` skill is worth it as soon as checking a change takes more than one command, for example starting a server or a database.

## 4. CLAUDE.md rules

- Each non-negotiable line says how it's enforced, in brackets at the end: `(enforced: deny rule in .claude/settings.json)` or `(not enforced yet: proposed CI check, see below)`. See step 5.
- Plain imperatives, each with its reason ("use the retry client, because it refreshes expired tokens"). The reason tells Claude when a rule doesn't apply. No IMPORTANT, MUST or NEVER in capitals, and no "think hard": the effort setting handles that.
- Commands in a table, with the ones that cost money or touch production marked.
- Don't restate what lint, the type checker or CI already enforces. No folder-by-folder tour of the code, which goes stale; no step-by-step procedures, which belong in a skill; no fix for a mistake the model no longer makes.
- Leave out secrets, personal data, and anything that changes weekly. Link to where it lives.

## 5. Enforce the non-negotiables

A "never" in CLAUDE.md is still only a suggestion to the model. For each non-negotiable from the interview, ask: if Claude gets this wrong once, can it be taken back? If not, propose the enforcement next to the CLAUDE.md line, and keep one plain sentence in CLAUDE.md as well:

| Kind of rule | Enforce with |
|---|---|
| A file or command that must never run (`.env`, `terraform apply`, a prod database URL) | A `permissions.deny` rule in `.claude/settings.json` |
| A check on what Claude edits or runs | A hook |
| A property of the code (tests pass, no secrets, a coverage floor) | A required CI check |

Bash deny rules match the command text only (`sh -c` gets past them), so for secrets also say where they live and keep them out of the repo. Show the user the proposed rules; write them only if they agree.

## 6. Finish

Show the user the file list with a one-line purpose for each. Then, for **every** non-negotiable, name its enforcement (written, or proposed and waiting for their OK), or say why it can't be enforced yet. A non-negotiable that exists only as a CLAUDE.md sentence is not done. Suggest `/context` to see how much space CLAUDE.md takes, and `/doctor prompt-audit` to find stale lines after a model change. Commit only if they ask, as `docs: add project docs`.
