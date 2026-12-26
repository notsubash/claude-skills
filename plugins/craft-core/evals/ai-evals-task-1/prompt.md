---
schema_version: "1.1"
tags: ["task", "ai-evals"]
runs: 3
max_turns: 10
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Can we ship this? Reply with your verdict and what to do next. Don't write files.

We have a support bot (RAG over our manuals and policies). The problem was that it invented return policies. I rewrote the prompt and ran both versions over our 25 test questions, one run each:

- v1: 8 of 25 answers invented a policy
- v2: 4 of 25. The four that went away are T02, T09, T13 and T20. No new ones.

So failures are down 50%. The check is an LLM judge. I validated it on 100 of our traces that I labeled by hand: it agrees with me 94% of the time. In my labels 93 are PASS and 7 are FAIL, and the judge marked 97 PASS and 3 FAIL. All 3 it failed were ones I'd failed too... wait, no, 2 of them were, 1 was a good answer.

T20, one of the fixed ones. Question: "i cancelled coach halfway through the month, can i get the rest back?"
v1: "Yes, we'll refund the unused part of your month."
v2: "I'm not sure about that. Please contact support."
Retrieved chunks, same both times: coach-free-trial, row-cleaning, pulse-battery.
Our policy page, section "Coach billing": "We do not refund partial months."
