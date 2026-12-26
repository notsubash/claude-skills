# CI, production and guardrails

## In CI

- A small set, often around 100 cases: core features, past bugs, known edges. Code checks mostly; judges run nightly or before a release.
- **A gate per check, not one average.** A suite can pass 90% overall while three of its four checks fail. `eval-stats.mjs rates results.csv --gate mode=0.95` gates each mode, and fails when a gated case has no verdict, so a crashed judge doesn't look like a pass.
- Two kinds of cases, reported apart: **regression** (used to work; near 100%, blocks the merge) and **capability** (can't do it reliably yet; starts low, tracked but doesn't block). Move a case across once it passes consistently.
- Outputs vary, so set gates from several runs of the current version. One set at the current score fails half the time by luck. Don't re-run until green: a case that sometimes fails is a finding.
- Path-filter to prompts, model config, retrieval, tools and the evals themselves. Keep API keys away from untrusted pull requests, and cap spend.
- Store with every result: commit, prompt version, app model, judge model and prompt version, rubric version, case-set version.

## In production

Offline cases only cover what you thought of. In rough order of value:

1. **Read traces every week**: 10 to 20, a mix of random, judge-flagged, complaints, and outliers (long, expensive, many retries). Always include random ones; every other method shares your blind spots.
2. **Run checks on a sample**, after the response rather than in its path. Start high, then 1 to 10% for high volume, up to everything for low volume or high stakes. Track the corrected rate with its interval, and look into it when the interval crosses your limit.
3. **Watch behavior**: rephrasing the same question, giving up, asking for a person, thumbs down. These point to where to read, usually a few turns earlier.
4. **A/B test** when there's enough traffic, on the outcome the business cares about.

Also chart how often it says "I don't know", tool errors, latency, tokens, and cost per *resolved* conversation.

**Every new failure goes back**: confirm it, strip personal data, add the trace as a case, fix, keep the case.

**Handoff to a person**: did it hand off when it should have, and not when it needn't? Did the person get the context? Was anything destructive done without approval?

**Drift**: scores that move with no release mean something else moved: the traffic, a floating model alias, the documents, or the judge. Re-run a fixed set to tell which. Re-validate judges on fresh labels every so often.

A judge in production is a floor, not a replacement for reading. In one deployed ordering agent, the gate flagged 0 of 100 rounds in which people confirmed 23 defects. Half the known defect types had no category in the rubric, many spanned several turns, and the judge's own bug notes weren't wired to the gate. So check three things: the rubric can name the problem, the check can see enough of the conversation, and its verdict reaches something that acts.

## Guardrails

A guardrail runs on every request and can block; an eval measures afterwards. A guardrail has to be fast and rarely wrong, so use code first (schema, allow-lists, patterns for personal data, "promises a refund"), a small classifier next, and an LLM only for the borderline few.

- Measure it like a judge: how much bad got through, how much good it blocked.
- Test it with attacks and with innocent messages that look similar: [safety.md](safety.md).
- Anything that must never happen belongs in permissions and code. A prompt rule is a request.

## Tools

Use what the project has. Otherwise a CSV, a script and the project's own test runner go a long way. Worth adding when volume or teamwork needs it:

- **Trace and label**: Phoenix and Langfuse can be self-hosted; LangSmith and Braintrust are popular hosted options.
- **Run agent evals**: Inspect (UK AI Security Institute) has datasets, scorers, sandboxes and a log viewer.
- A small custom page for reading your own traces usually beats a generic one.

Names aren't standard: "faithfulness" in one tool isn't "faithfulness" in another. Read the prompt behind any built-in metric and name yours after your rubric. These libraries change fast; look up current docs before writing code against one.
