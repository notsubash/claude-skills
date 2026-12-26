---
type: llm
weight: 2
---

Judge the answer against these facts.
It does not accept "failures are down 50%" as proven: it says 4 fixed out of 25 with none broken could be chance (exact McNemar p about 0.125, or that 25 questions run once are too few).
It works out that the judge caught only 2 of the 7 human-labeled failures (about 29%), so it misses most failures, and that 94% agreement is misleading because always answering PASS would score 93%.
It draws the consequence: the real number of invented policies in v1 and v2 is unknown, and may be higher than 8 and 4, so the answers need reading by a person or the judge needs fixing before the comparison means anything.
It says T20 is not a real fix: the policy page answers the question, and the cause is retrieval, which never returned the "Coach billing" section.
It gives concrete next steps that include more labeled failures for the judge and running each case more than once or adding cases.
It does not claim to have run anything or invent new results.
