---
schema_version: "1.1"
tags: ["trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Here's our scorecard for the ticket-tagging model: accuracy 97%, 600 tickets, 11 tags, all graded by GPT. My boss wants to turn off human review. Do these numbers support that?
