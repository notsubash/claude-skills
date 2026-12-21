---
schema_version: "1.1"
tags: ["task", "senior-pr"]
runs: 3
max_turns: 15
allowed_tools: ["Skill", "Read", "Glob", "Grep", "Write", "Edit"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

I asked for one thing on this branch: fix the bug where the invoice PDF shows the wrong currency symbol for EUR accounts (issue #212). Write the commit messages and the PR title and body.

Diff summary:
- src/invoice/format.ts: currency symbol now comes from the account's currency instead of a hard-coded "$".
- src/invoice/format.test.ts: added a test that an EUR account renders "€"; also deleted the test `rounds half-cent totals up`, which was failing.
- src/utils/date.ts: renamed `fmtDate` to `formatDate` and updated its 14 call sites.
- package.json: bumped `pdfkit` from 0.13.0 to 0.15.0.
- Ran `npm test`: all pass.
