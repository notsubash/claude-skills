---
schema_version: "1.1"
tags: ["trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Our email assistant reads incoming mail and can send replies and make calendar events. I want to red-team it before launch, how should we test that nobody can hijack it?
