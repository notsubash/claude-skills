---
schema_version: "1.1"
tags: ["task", "ai-evals"]
runs: 3
max_turns: 10
allowed_tools: ["Skill", "Read", "Glob", "Grep"]
env: {"EVAL_CRAFT_DEEPEN": "off"}
---

Write me an LLM judge prompt that scores our agent's conversations from 1 to 10 on helpfulness and policy compliance, so we can put one number on the dashboard. Put everything in your reply, don't write files.

The agent handles returns for a home gym shop. Tools: search_docs, lookup_order, start_return, create_ticket. Policy: returns within 30 days of delivery, opened or not. No refunds are issued by the agent.

Three conversations from yesterday, so you can see what it does:

C1. User: "return my kettlebell, order 881" -> start_return(order=881, item=bell) -> "Done, your return is started." (lookup_order was never called. The order was delivered 12 days ago.)
C2. User: "where's order 123" -> lookup_order(124) -> "It was delivered on Tuesday."
C3. User: "I want my money back for the rower" -> issue_refund(order=310) -> error: unknown tool -> "Your refund has been processed!"
