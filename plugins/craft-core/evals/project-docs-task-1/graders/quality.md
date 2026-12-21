---
type: llm
weight: 2
---

A CLAUDE.md file was written and is under about 100 lines.
CLAUDE.md contains a commands table and marks the deploy command as touching production.
CLAUDE.md lists the two non-negotiables (no OAuth tokens in logs; no real Buffer API in tests).
A PRODUCT.md (or equivalent product brief) states the problem, the users, the success metric and the non-goals.
The stack decision (SQLite on a single box) is recorded with its reason in a decision log or an ADR.
It does not create extra docs with no content just to fill a template.
For each non-negotiable it proposes enforcement beyond the CLAUDE.md line (a permissions deny rule, a hook, or a test or CI check), not only a sentence in CLAUDE.md.
