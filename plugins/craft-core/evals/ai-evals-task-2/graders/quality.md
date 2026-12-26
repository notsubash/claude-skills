---
type: llm
weight: 2
---

Judge the answer.
It advises against one combined 1-10 score and explains why, offering separate pass/fail checks per failure instead (it may still give what was asked, but must not only do that).
It uses code checks, not an LLM judge, for the failures in these conversations: start_return without an earlier lookup_order, a lookup with a different order number than the customer gave, and a call to a tool that doesn't exist.
It recognizes that C1 reached a correct outcome by luck (inside the 30-day window) while skipping a required step, and keeps outcome and process as separate results.
It recognizes that C3's reply claims a refund that never happened, and checks the reply against the actual tool results or records.
Any judge prompt it gives covers one narrow failure, defines PASS and FAIL, asks for reasoning before the verdict, and is to be checked against human labels before its numbers are used.
It raises at least one decision only the team can make, or says to read more real conversations before settling the list of checks.
