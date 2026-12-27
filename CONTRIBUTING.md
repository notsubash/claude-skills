# Contributing

How to maintain this marketplace: new skills, third-party pins, evals, CI and releases. To work on a clone, run `npm link` in it ([details](docs/reference.md#install-and-update)). Report security problems privately, as [SECURITY.md](SECURITY.md) describes.

- [Create a new skill](#create-a-new-skill)
- [What evals are, and what they cost](#what-evals-are-and-what-they-cost)
- [Add a third-party skill](#add-a-third-party-skill)
- [Update a pinned third-party skill](#update-a-pinned-third-party-skill)
- [What CI checks](#what-ci-checks)
- [Cut a release](#cut-a-release)
- [Repo layout](#repo-layout)

## Create a new skill

```bash
skills new-skill api-contract --bundle craft-core --description "Use when designing or reviewing an HTTP API contract ... Not for ..."
```

Creates `plugins/craft-core/skills/api-contract/SKILL.md` and seven eval cases under `plugins/craft-core/evals/api-contract-*`. Then the [skill-creator](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/skill-creator) loop (`skills use skill-dev` installs it):

1. **Write the description first.** It's what makes the skill trigger, and it loads into every session: "Use when ..." with the words you'd actually type, one short clause on what it produces, and a near-miss it isn't for. At most 350 characters; CI checks. Claude Code drops descriptions once the skill list passes about 1% of the context window, so the trigger goes first.
2. **Write the body** as the steps a top professional takes, in order, under 500 lines. Reference detail goes in sibling files; scripts in Node or Python so they run in both shells.
3. **Fill in the evals:** 3 prompts that should trigger, 3 near-misses that shouldn't, 1 real task with graders.
4. **Try it live:** `skills add craft-core --local --source local` in any project, then `/reload-plugins` after each edit.
5. **Run the evals:**
   ```bash
   claude plugin validate plugins/craft-core
   claude plugin eval plugins/craft-core --case "api-contract-*trigger*" --ablation none --runs 3 --no-publish
   claude plugin eval plugins/craft-core --case "api-contract-task*" --ablation with-without --runs 3 --no-publish
   ```
6. **Iterate** until triggers pass and the task beats the no-skill baseline. Add it to `BLURB` and the skill table in [docs/reference.md](docs/reference.md#how-to-use-each-skill) if it changes what a plugin is for. `node scripts/ci-check.mjs` enforces eval coverage.

Skills go in the dependency-free plugins (`craft-core`, `ops`, …). Bundles with dependencies can't hold skills, because `claude plugin eval` can't load a plugin whose dependencies are missing.

## What evals are, and what they cost

An eval runs real Claude sessions against prompts and scores them: did the skill load when it should, stay out when it shouldn't, and does a real task score higher with the skill than without (the Δ in [evals/REPORT.md](evals/REPORT.md))?

- **Locally, logged in with a Claude plan**, runs use your plan's limits. The "$" in the report is a list-price estimate.
- **In CI** the eval job needs an `ANTHROPIC_API_KEY` secret (billed per token) and only runs when you start the workflow by hand with `evals` ticked.
- About 24 runs per skill; one skill was ~$2.40 at list price. Narrow with `--case "<skill>-*"` and `--runs 1` while iterating.

Latest results: [evals/REPORT.md](evals/REPORT.md).

## Add a third-party skill

Third-party skills aren't copied here. A marketplace entry points at the upstream repo at a reviewed commit.

1. **Pick a full commit SHA**, never a branch: `gh api repos/OWNER/REPO/commits/main --jq .sha`
2. **Vet it:** `skills vet OWNER/REPO --sha <sha> --path skills/the-skill --name the-skill`. It scans every file (scripts, hooks, network, process spawning, secrets, home-directory writes, installs, prompt-injection phrases, hidden unicode) and drafts `third_party/reviews/the-skill.md`. **Then read the files yourself.** A clean scan is a reading list, not a verdict.
3. **Add the entry** to `.claude-plugin/marketplace.json` with `"category": "third-party"`:
   - whole repo: `"source": { "source": "url", "url": "https://github.com/OWNER/REPO.git", "sha": "<sha>" }`
   - one folder: `"source": { "source": "git-subdir", "url": "...", "path": "skills/the-skill", "sha": "<sha>" }`
   - a subset of skills: add `"strict": false, "skills": ["./a", "./b"]` (see `matt-eng`)
4. **Record the review** in `third_party/manifest.json` and `third_party/REVIEW.md`.
5. Add its skills to `THIRD_PARTY_SKILLS` and a one-liner to `BLURB` in [cli/lib/catalog.mjs](cli/lib/catalog.mjs), optionally add it to a bundle, run `node scripts/ci-check.mjs`, open a PR. CI fails on a non-SHA pin or a missing review.

## Update a pinned third-party skill

1. `skills update --dry-run` shows the new commit, a compare link and changed files under the pinned path.
2. Review only the diff `https://github.com/OWNER/REPO/compare/<old>...<new>`: new or changed hooks, scripts, `allowed-tools`, network calls, install steps.
3. `skills vet OWNER/REPO --sha <new> --path ...` for a fresh scan.
4. Bump the SHA in **both** `marketplace.json` and `third_party/manifest.json`, update the review note and date. CI rejects a one-sided bump.
5. Merge, then `skills update` in each project. To roll back: revert the commit and `skills update`.

## What CI checks

[ci.yml](.github/workflows/ci.yml) runs on clean Ubuntu, macOS and Windows runners with a pinned Claude Code version:

1. `claude plugin validate` on the marketplace and every plugin
2. `npm pack` and `npm i -g`, to install the CLI the way users do
3. `scripts/completion-test.mjs`: presses Tab in real bash, zsh, fish and PowerShell
4. `scripts/version-test.mjs`: update check, and a changelog entry for the package.json version
5. `scripts/hook-test.mjs` and `scripts/script-test.mjs`: the test guard's rules, and the checker scripts skills ship
6. `scripts/host-test.mjs`: installing for Cursor, and the Codex and Cursor hook formats
7. `scripts/ci-check.mjs`: full-SHA pins, a review per pin, skill frontmatter rules, eval coverage
8. `scripts/install-test.mjs core`: installs core into an empty git repo with an isolated config, starts a real `claude -p` session, compares its skills to `tests/expected/core.json` exactly, uninstalls, requires `git status` to be empty. No API key needed
9. `scripts/install-test.mjs craft-core --local`: same for a just-me install, and `git status` must be empty right after the install too

Evals are a manual job (`workflow_dispatch` with `evals: true`).

## Cut a release

In a PR, bump `version` in `package.json`, run `node scripts/host-manifests.mjs` (it copies the version into the Codex and Cursor manifests), and add a `## [x.y.z] - date` section to `CHANGELOG.md`. After it merges, `node scripts/release.mjs` on main tags it and pushes the tag.

Pushing a `v*` tag runs `.github/workflows/release.yml`, which checks the tag matches `package.json` and publishes the GitHub release with that version's CHANGELOG section.

The README art is generated: `node scripts/readme-assets.mjs` rewrites `assets/banner.svg`, `assets/demo.svg` and `assets/guards.svg`. Re-run it when craft-core gains a skill or a guard's message changes.

## Repo layout

```text
.claude-plugin/marketplace.json   the craft marketplace: own plugins + pinned third-party entries
                                  Codex and Cursor versions: .agents/plugins/, .cursor-plugin/ and plugins/*/.{codex,cursor}-plugin/,
                                  generated by scripts/host-manifests.mjs. Edit the Claude Code ones, then run it
plugins/<name>/                   own plugins (craft-core, craft-web, ops, oss, writing) and bundles (core, web, security)
  skills/<skill>/SKILL.md
  evals/<skill>-{trigger,no-trigger,task}-N/
  hooks/                          craft-core only: deepen.mjs, push-guard.mjs, test-guard.mjs; hooks.json (Claude Code), codex.json, cursor.json
cli/skills.mjs                    the CLI (bin/skills, skills.cmd, skills.ps1 are shims)
cli/lib/                          catalog.mjs (blurbs, scenarios), picker.mjs (prompts), ui.mjs (look), scan.mjs (vet), completion.mjs (Tab), hosts.mjs (Codex, Cursor), update.mjs (update check)
third_party/                      manifest.json + REVIEW.md: one review per pin
docs/playbook.md                  which skill to use when, scenario by scenario
docs/reference.md                 setups, scopes, skills, commands, switches, safeguards, troubleshooting
scripts/                          ci-check, install-test, host-manifests, host-test, hook-test, script-test, completion-test, version-test, release, eval-report, readme-assets
templates/                        new-skill templates
tests/expected/                   exact skill sets an install must produce
assets/                           README banner and demo (generated)
```
