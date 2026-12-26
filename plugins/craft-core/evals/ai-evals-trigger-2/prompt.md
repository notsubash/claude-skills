---
schema_version: "1.1"
tags: ["trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

I changed the system prompt of our contract summarizer and swapped the model too. Results for both versions are in results/v1.csv and results/v2.csv. Is the new one actually better?
