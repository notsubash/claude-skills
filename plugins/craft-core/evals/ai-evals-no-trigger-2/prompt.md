---
schema_version: "1.1"
tags: ["no-trigger", "ai-evals"]
runs: 3
max_turns: 3
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Add OpenTelemetry tracing to our agent loop so we can see token usage and latency per LLM call in Grafana.
