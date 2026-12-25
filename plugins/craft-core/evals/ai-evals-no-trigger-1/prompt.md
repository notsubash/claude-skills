---
schema_version: "1.1"
tags: ["no-trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Write pytest tests for parse_invoice() in src/invoices.py. It takes the JSON our LLM extractor returns and turns it into an Invoice dataclass.
