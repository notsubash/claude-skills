---
schema_version: "1.1"
tags: ["no-trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Check my branch for security problems before I push. It adds a login endpoint and a password reset flow.
