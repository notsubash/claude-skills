---
schema_version: "1.1"
tags: ["trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

We use GPT to grade our RAG answers for faithfulness and it says 96%, but customers keep complaining about made-up answers. Can we trust that grader?
