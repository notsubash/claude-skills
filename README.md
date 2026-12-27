<p align="center">
  <img src="assets/banner.svg" alt="craft: my Claude Code skills, picked per project" width="100%">
</p>

<p align="center">
  <a href="https://github.com/notsubash/claude-skills/actions/workflows/ci.yml?query=branch%3Amain"><img src="https://github.com/notsubash/claude-skills/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI on main"></a>
  <a href="https://github.com/notsubash/claude-skills/releases/latest"><img src="https://img.shields.io/github/v/release/notsubash/claude-skills?label=release&color=f5a623" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f5a623" alt="MIT license"></a>
  <a href="docs/reference.md#bundles-and-plugins"><img src="https://img.shields.io/badge/skills-18_own_%C2%B7_43_pinned-f5a623" alt="18 of my own skills, 43 pinned third-party ones"></a>
  <br>
  <a href="https://code.claude.com"><img src="https://img.shields.io/badge/Claude_Code-%E2%89%A5_2.1.300-1b1e24" alt="Claude Code 2.1.300 or newer"></a>
  <a href="docs/reference.md#codex-and-cursor"><img src="https://img.shields.io/badge/also_in-Codex_%C2%B7_Cursor-1b1e24" alt="My own plugins also work in Codex and Cursor"></a>
  <a href="docs/reference.md#install-and-update"><img src="https://img.shields.io/badge/runs_on-Windows_%C2%B7_macOS_%C2%B7_Linux-1b1e24" alt="Runs on Windows, macOS and Linux"></a>
</p>

**craft** is a set of skills for Claude Code: instructions it loads when a task calls for them, like raising a PR, checking a branch for security problems or triaging a bug. Some are mine. The rest are third-party, pinned to commits I've read line by line. The `skills` command installs the ones a project needs.

<p align="center">
  <img src="assets/demo.svg" alt="Running skills: pick a scenario, choose just-me scope, check craft-core, install" width="100%">
</p>

## Install

You need [Node 22+](https://nodejs.org), git and [Claude Code](https://code.claude.com) 2.1.300 or newer.

```bash
npm i -g github:notsubash/claude-skills#semver:x
```

Or run `npx github:notsubash/claude-skills#semver:x` to use the picker without installing the command. It still installs the skills you choose.

## Try your first skill

1. In a git project, install my core skills just for you:

   ```bash
   skills use existing-repo
   ```

2. Start Claude Code there. If it's already open, run `/reload-plugins`.
3. Give the `deepen` skill a rough request:

   ```text
   /craft-core:deepen add search to my notes app
   ```

Claude should tell you what an expert would add, then show a sharper version of your prompt and ask whether to run it. It doesn't start the task until you answer.

Most other skills need no command. Say "raise a PR" or "security check before I push" and the matching one loads.

To choose for yourself, run `skills`. It asks what you're doing and where to install, and shows a plan before changing anything.

## What it changes in your project

The steps above add two files, `.claude/settings.local.json` and `.claude/craft.lock.local.json`. Git ignores both, so there's nothing to commit. Skill files are never copied into the project.

Claude also works under some limits:

<p align="center">
  <img src="assets/guards.svg" alt="Claude is blocked from git reset --hard, asks before skipping a test, and warns before pushing an auth change without a security check" width="100%">
</p>

- **It can't** read the usual `.env` files (such as `.env` and `.env.local`), throw away uncommitted work (`git reset --hard`, `git clean`, `git restore`, even `--staged`) or merge PRs.
- **It asks you** before weakening a test, such as skipping it or deleting an assertion.
- **You both get a warning** when it pushes sensitive changes, such as auth or CI, without a security check.

The rules match the text of a command, so they stop mistakes, not an attacker. See [every rule](docs/reference.md#safeguards), or [turn the guards off](docs/reference.md#switches).

To undo all of it: `skills remove craft-core --local`.

The first time you run `skills` in a terminal, it also sets up tab completion in your shell profile. `skills completion uninstall` removes that.

### Where skills can live

| Scope | Flag | Who gets them |
|---|---|---|
| Shared | `--shared` | Everyone on the repo. You commit two files, and they run `skills sync` once |
| Just me | `--local` | Only you, in this project |
| Everywhere | `--global` | Only you, in every project |

## What's inside

- **craft-core**: PRs, security checks, project docs, product and architecture decisions, honest tests, AI evals
- **ops**: incidents, bug triage, monitoring, dependency updates, releases, maintenance
- **craft-web**: redesigning and polishing UI
- **oss**: contributing to open source
- **writing**: drafts in your own voice, and checking the numbers in a chart or post

Three bundles add third-party plugins: **core** (craft-core and ops, plus planning and test-first skills), **web** and **security**. Run `skills list` to see everything, or `skills info <name>` to see what a plugin does before you install it.

My own plugins also work in [Codex and Cursor](docs/reference.md#codex-and-cursor).

## More

- [Playbook](docs/playbook.md): what to type for a new project, an inherited repo, an incident and more
- [Reference](docs/reference.md): every skill, command, switch and safeguard
- [Troubleshooting](docs/reference.md#troubleshooting)
- [Third-party reviews](third_party/REVIEW.md) and [eval results](evals/REPORT.md)
- [Contributing](CONTRIBUTING.md), [changelog](CHANGELOG.md) and [security policy](SECURITY.md)
