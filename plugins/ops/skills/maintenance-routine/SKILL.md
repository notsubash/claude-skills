---
name: maintenance-routine
description: Use when the user asks for a weekly, monthly or quarterly maintenance or health check, an ops review or checklist, or to schedule recurring checks for a live app. Ends in a red, amber, green report with owned actions. Not for fixing a bug (bug-triage) or doing upgrades (dep-upgrade).
---

# Maintenance routine

Production degrades quietly: certificates expire, backups stop working, flags pile up, dependencies age. A short, fixed routine catches it before users do. The routine finds and routes problems; the other skills fix them.

## 1. Look first

Run the cadence the user asked for (weekly by default). Find the previous report (default `docs/ops/`) and carry over open actions. Find what tools exist: error tracker, dashboards, CI, the update bot, hosting and billing consoles, `gh`. If something can't be checked from here, list it as a manual step for the user rather than guessing.

## 2. Weekly (30–60 minutes)

| Check | How | Route to |
|---|---|---|
| New and top errors since last week, by release | Error tracker, sorted by users affected | bug-triage |
| SLO and error budget burn | Dashboard; budget used vs plan | observability, or reliability work if over |
| Dependency PRs that cleared the 7-day cooldown; new advisories | Update bot PRs, `npm audit` or equivalent, reachability | dep-upgrade |
| Failed or flaky CI on main | `gh run list --branch main --status failure` | bug-triage (flaky section) |
| Open PRs and branches older than 2 weeks | `gh pr list`, `git branch -r --sort=committerdate` | Close or finish |
| Support and feedback themes | Inbox, tickets, reviews: top 3 recurring | product-lens |
| Cost anomalies | Billing console, week over week | Investigate if up >20% unexplained |

## 3. Monthly

- **Restore a backup** to a scratch environment and query it. A backup you haven't restored is a hope, not a backup. Record restore time.
- TLS certificates and domains: expiry dates more than 30 days away, auto-renew working.
- Secrets and tokens due for rotation; tokens with no expiry; unused API keys.
- Access review: remove people and integrations that no longer need access (hosting, DB, registry, GitHub, error tracker).
- Feature flags at 100% for more than two weeks: remove them (release skill).
- Runtime and framework end-of-life dates (Node, Python, database version) inside the next 6 months: plan the upgrade.
- Storage and database growth trend; slow queries list.
- **Docs that drifted.** Commands in `CLAUDE.md`, the README and the `verify` skill that no longer run, paths that moved, and rules for problems that no longer happen. Fix or delete them (project-docs). A stale rule is worse than none: the agent follows it.
- **Review comments that repeat.** Read the month's merged PRs (`gh pr list --state merged --limit 50`, then their review comments). A comment made twice becomes a test, a lint rule or one line in `CLAUDE.md` or `REVIEW.md`, so nobody has to make it a third time.

## 4. Quarterly

- Prune alerts: delete or downgrade any that fired without needing action or never fired.
- Review SLO targets against what users actually needed.
- Disaster-recovery drill: rebuild a service from scratch with the docs. Fix the docs where they were wrong.
- Tech debt review, stated as cost (days lost per feature, incidents caused), not taste.
- License and dependency inventory; drop unused packages.

## 5. Report

Write `docs/ops/YYYY-MM-DD.md` (or post where the team reads it):

```
# Ops check YYYY-MM-DD
Overall: GREEN | AMBER | RED

| Area | Status | Finding | Action | Owner | Due |
```

Keep it to one screen: findings and actions only, no restating what was healthy beyond the status column. Carry unfinished actions forward and flag any carried twice.

## 6. Make it recurring

If it isn't scheduled yet, offer one:
- **Claude Code `/schedule`**: a cloud routine that runs this skill weekly and writes the report.
- **GitHub Actions `schedule:` cron** for the scriptable checks (certificate expiry, `npm audit`, stale PRs), opening an issue on findings.
- A calendar slot for the manual steps (backup restore, access review).

## 7. Verify

Each line in the report cites its source (a link, a command and its output, or "manual: not checked"). Nothing is marked GREEN without having been checked this run.
