# Checks by kind of task

Start from how *your* app fails. This table is where to look first, and the trap in each.

| Task | First check | Trap |
|---|---|---|
| Classification, routing | Precision and recall **per class** | Accuracy hides a class it never gets right |
| Extraction | Per field: right, wrong, missing, invented | Valid JSON with wrong values |
| Summaries | Every claim is in the source; the must-have facts are there | Fluent, faithful, and missing the point |
| Question answering | Matches a reference fact; admits when it doesn't know | Never testing unanswerable questions |
| SQL | Run it, compare results | Right by luck on one small database |
| Code | Tests the model didn't see, existing tests still pass | It edits or special-cases the tests |
| Translation, rewriting | Meaning kept, terms and names right, by someone who speaks both | Judging in a language nobody on the team reads |
| Drafting, creative | Which of two is better, blind, ties allowed | One person's taste, or longer looking better |
| Images, audio | Judge each stage: heard or seen correctly, then answered correctly | Blaming the answer for a transcription error |

## Classification and routing

- Report a confusion matrix and the plain baseline (always the most common class). Weigh errors by cost: urgent marked routine is worse than the reverse.
- Include inputs that fit no class and inputs that fit two. Decide what's right for each.
- If the model gives a score, choose the cut-off on tuning cases, not on the reported ones, and see how many land near it. Many near the line means a small shift changes everything.
- Rare classes need extra cases, or their numbers mean nothing.
- Compare with something simple: rules or a small classifier may match it for far less.

## Extraction

- Normalize before comparing (dates, currency, spaces, case), or correct answers fail. Keep the rules in one tested function.
- "Not in the document" is a right answer. Test documents that lack the field; that's where values get invented.
- For lists, match items first, then score missing and extra ones apart.
- Check the figures add up (line items to total). It costs nothing and needs no labels.

## Summaries

- Two checks: **supported** (each claim traces to the source) and **covers** (a short list of facts this summary must have, written per document). One alone is easy to game: a one-line summary is always supported.
- Look for wrong attribution, dropped "not", swapped numbers and names. Compare numbers and names in code.
- Test the longest documents, with the key fact in the middle.

## SQL and code

- Same results on several databases, including one with nulls, duplicates and no matching rows. Order only matters if the question asked for it.
- For code: tests hidden from the model, the existing suite, and a look at the diff for size and unrelated changes. Run it in a sandbox.
- If there's more than one fair reading of the request, say which you accept or give the ambiguity back as a clarifying question.

## Open-ended writing

- Compare pairs, blind, in both orders, with ties. Several raters, or accept that you're measuring one person's taste.
- Split "is it good?" into things you can see: follows the brief, no invented facts, right length, right tone for the reader.
- In production, the best signal is what people do with it: sent as is, edited, thrown away.

## Every task: look at slices

Report by language, customer type, input length, channel and difficulty. An average can rise while one group gets worse. Validate a judge per language too; agreement in English says little about Nepali or German.
