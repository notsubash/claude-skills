---
name: ai-evals
description: Use when evaluating an LLM feature, RAG pipeline, chatbot or agent, or reviewing its eval code or results - writing evals, finding failures, checking an LLM judge, whether a prompt or model change helped, red-teaming, gating evals in CI. Ends in pass rates per failure mode. Not for code tests (test-integrity), tracing (observability) or skills.
---

# AI evals

An eval is only worth something if a better score means a better product. Teams miss that by scoring what's easy ("helpfulness: 4.2") before looking at how the app actually fails. So: read real outputs, name the failures, check each one the cheapest way that works, and prove the check agrees with a person.

**Three rules above the rest.**
- **A person defines good.** You can collect traces, propose labels, group notes, write checks and do the math. You can't be the ground truth: labels you made are marked `draft` until the user or their domain expert confirms them, and are never reported as human labels.
- **Never move the goalposts.** Don't edit cases, graders, thresholds or the rubric in the same step as the change being measured, and don't tune the app on the cases you report. If a case or grader is wrong, fix it, say so, and re-run both versions.
- **Report only what ran.** Give counts with every rate ("4 of 25", not "16%"). No invented traces, scores or labels.

## 1. Look first, then start at the right step

Read the prompts, the model calls, the retrieval and tool code, and any traces, evals, rubrics or dashboards that exist. Find who decides what a right answer is. Then:

| Situation | Start at |
|---|---|
| Early prototype | Read 20 outputs, fix the obvious, look again. That's a fine eval; stop there until it hurts |
| No evals, or only generic scores | Step 2 |
| Inherited eval suite | "Reviewing" at the end |
| Known failure, no way to measure it | Step 3 |
| "Can we trust this judge?" | Step 5 |
| "Did this change help?" | Step 6 |
| "Can we move to the new or cheaper model?" | Step 6, with "Changing models" in [references/harness.md](references/harness.md) |

Read the reference that fits as well:

| The app or the job | Reference |
|---|---|
| Classifier, extraction, summaries, SQL or code, translation, drafting | [references/task-types.md](references/task-types.md) |
| RAG, tools, conversations, multi-agent | [references/rag-and-agents.md](references/rag-and-agents.md) |
| Reads untrusted text, sees private data, takes actions, or could harm someone | [references/safety.md](references/safety.md) |
| Building the runner, choosing how many cases and trials, comparing models | [references/harness.md](references/harness.md) |
| CI gates, production traffic, guardrails | [references/ci-and-production.md](references/ci-and-production.md) |

Limits known up front (latency, cost, output format, "never promise a refund") are decided now and checked in code. Everything else is discovered by reading.

**Ask before spending or sending.** Estimate calls (cases × trials × versions, plus judges) and cost before a large run. Traces can hold personal data: don't send them to a new service without the user's OK.

## 2. Find how it fails

Full method, including writing synthetic questions: [references/error-analysis.md](references/error-analysis.md).

1. **Get about 100 varied traces** (20 to 50 for a first look). Real ones beat synthetic. Save everything the model saw: system prompt, history, retrieved chunks, tool calls and results, final answer, versions.
2. **The user reads the first 30 or so and writes a plain note on each, or PASS**, before seeing your guesses, which would anchor them. Build them a local page to do it with the keyboard: `make-review.mjs` (step 7). Handing it over, say only what's wrong with the *data* (missing fields, duplicates) and that you'll compare notes afterwards; keep the failures you spotted to yourself until their labels are in. Can't decide? `UNRESOLVED`, plus what they'd need to know.
3. **Note the first thing that went wrong**, since later errors often follow from it. Keep the failure ("assumed the device") apart from its cause (retrieval returned the wrong manual): the same failure can have different causes.
4. **Group the notes into failure modes** in the app's own words ("invents a policy"), not "hallucination score". Count each over *all* traces read, passes included.
5. **Go back over the early ones.** What counts as good shifts while reading, so the first labels follow an older standard than the last.
6. **Keep reading until new traces stop adding modes.** Rank by frequency × harm; a rare one that could hurt someone outranks a common annoyance.

Now fix what's plainly broken. If the prompt never asked for the behavior, ask for it. Build an automated check only for failures that persist, that you'll iterate on, or that must never return.

## 3. Write down what counts

One rubric entry per failure mode: a definition you can observe in the trace, PASS, FAIL, edge cases already decided, two examples of each label with borderline ones, what to ignore, a version. Template: [references/rubric-and-judge.md](references/rubric-and-judge.md).

- **Pass or fail, not 1 to 5.** Nobody agrees on a 3 versus a 4. For shades, use several yes/no checks.
- **Surface the hidden decisions and put them to the user.** "Is sensible advice that isn't in our docs a failure?" has no default answer.
- **Test the rubric on people first.** Two reviewers label the same 20 or so alone, then `eval-stats.mjs agree`. Below 0.6 kappa, fix the rubric, not the reviewers. With one decider, have them relabel a sample a few days later. Nobody should see the judge's verdict, or each other's, while labeling.

**Cases** go in version control: input, the context it depends on, what makes an answer acceptable, where it came from. Cover complete, partial and missing information, and both sides of each behavior (should search / shouldn't, should refuse / shouldn't), or you'll optimize into the opposite failure. Slip in easy ones for balance, but report hard ones apart. Every case needs one known answer that passes its graders. A case that fails 100% of the time usually has a broken case or grader.

## 4. Pick the cheapest check that works

| What you're checking | Use |
|---|---|
| Parsing, retrieval function, tool code | Ordinary unit tests (test-integrity) |
| One right answer: label, SQL, extraction | Compare the *result* (run the query; match the label), broken out per class |
| Format, banned phrase, real product or tool name, required argument | Code |
| An action | The end state: does the return record exist? Not the reply that says so |
| A judgment call people already agree on | An LLM judge, one per failure mode |
| High stakes, or people don't agree | A person |

BLEU, ROUGE and embedding similarity don't tell you whether an open-ended answer is right. Off-the-shelf "helpfulness" or "faithfulness" scores are fine for finding traces to read, not as your quality number.

## 5. An LLM judge has to earn trust

Prompt template, bias list and fixes: [references/rubric-and-judge.md](references/rubric-and-judge.md).

1. **Write it from the rubric**: one failure mode, PASS and FAIL criteria, a few labeled examples, reasoning before the verdict, `UNKNOWN` allowed when the evidence isn't there, and only the part of the trace it needs.
2. **Collect human labels**: 100 to 200, with enough failures. Aim for 30 to 50 FAIL *and* 30 to 50 PASS in each of dev and test. If failures are rare, go find more.
3. **Split once**: 10–20% for examples in the prompt, the rest half dev, half test. Iterate on dev, reading every disagreement: the judge, the label and the rubric can each be the one that's wrong.
4. **Run the test set once**, then `eval-stats.mjs judge`. Used it to improve the prompt? It's dev now; label a fresh one.

Report two numbers, never accuracy alone: **failures caught** and **good ones passed**. When 5% of traces fail, a judge that always says PASS is 95% accurate. Around 90% on both is a good target and below 80% isn't usable; shift the balance by what a miss costs against a false alarm. ("TPR" means opposite things in different tools, depending on whether PASS or FAIL is positive. Say which.)

Pin the judge's model and prompt version and store both with every score. Change either and re-validate, because old and new scores don't compare.

## 6. Did the change help?

1. **Write it down first**: the hypothesis, the target failure mode, and the bar ("no invented policies, nothing that worked breaks").
2. **Change one thing.** Same cases, graders and app model for both versions, unless the model is the change.
3. **Run two groups**: the failures you're fixing, and known-good cases.
4. **Run each case 3 to 5 times**, from a clean state, with no cached answers. Temperature 0 isn't repeatable. For anything customer-facing a case passes only if every trial passes (pass^k): 75% per try is 42% three times in a row.
5. **Compare case by case** with `eval-stats.mjs compare`. Fewer than six flipped cases can't be significant, so 8 → 4 failures out of 25 is a promising sign, not a result. Zero failures has a margin too: 0 of 50 still allows about 6%. Small early gains are still worth keeping when the change is cheap and nothing broke; just don't call them proven.
6. **Read every answer that flipped, both ways.** A "fixed" case can be a new failure: the bot stops inventing a policy and now says "not sure" about one that is in the docs.

Fix at the simplest layer the evidence points to: data and retrieval, then prompt, tools and workflow, model, settings. Fixed failures stay in the suite as regression cases. When everything passes, the suite has stopped teaching you anything: add harder cases.

## 7. Verify

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/ai-evals/scripts/make-review.mjs" traces.jsonl --out review.html
node "${CLAUDE_PLUGIN_ROOT}/skills/ai-evals/scripts/eval-stats.mjs" rates results.csv --gate invents_policy=0.95
node "${CLAUDE_PLUGIN_ROOT}/skills/ai-evals/scripts/eval-stats.mjs" agree labels.csv reviewer_a reviewer_b
node "${CLAUDE_PLUGIN_ROOT}/skills/ai-evals/scripts/eval-stats.mjs" judge labels.csv human judge --flagged 40/500
node "${CLAUDE_PLUGIN_ROOT}/skills/ai-evals/scripts/eval-stats.mjs" compare before.csv after.csv
```

Outside Claude Code (Codex, Cursor), that path isn't filled in: run the same script from this skill's own `scripts/` folder.

`make-review.mjs` turns traces (JSONL, JSON or CSV with an `id`) into one offline page: pass, fail or unresolved by keyboard, a note, export to CSV. Add `--modes invents_policy,wrong_order` to label against the rubric. It leaves out fields that look like a verdict and says which. The page holds the traces, so keep it private if they are.

`eval-stats.mjs` reads a CSV with an `id` and one PASS/FAIL column per failure mode; repeat the id for repeated trials. `agree` and `judge` also join two files: `agree asha.csv:invents_policy ben.csv:invents_policy`. It gives intervals, kappa, exact p-values and the ids to read. Use its numbers rather than working them out yourself.

Before you call an eval done, prove it can fail: give each check a known-bad output and see it caught, and a known-good one and see it pass. Then read ten graded traces, passes included.

## Reviewing an existing eval setup

Report the worst first, quoting the prompt, code or number:
- Do the metrics come from failures someone observed, or a generic list?
- Has anyone compared each judge with human labels, on cases not used to build it? Failures caught, not just accuracy?
- One failure mode per judge, pass or fail? Is a judge doing code's job?
- Does a failed check change anything? Trace one from verdict to the gate, alert or person that acts on it.
- Are crashes, timeouts and refusals to judge counted apart, or quietly as passes? Are repeated trials real, or the same cached answer?
- Can a check exist and still miss the problem? A judge only finds what its rubric names, and one that reads a single turn can't see an error that spans turns.
- Do cases look like real traffic, with hard ones reported apart? Would an overall average hide a failing check?
- Are model, prompt, rubric and case versions stored with each score?
- If it reads untrusted text or takes actions, is anyone attacking it, and checking that it still helps honest users?
- When did a person last read traces?

## Output

For a new eval: **How it fails** (modes, counts, an example each), **Decisions for you** (rubric questions only the user can settle), **Checks** (mode → check → why the cheapest that works), **Results** (counts and intervals), **Not covered**, **Next step**. Someone wants one number for a dashboard? Give the share of conversations with no failures, with a line per failure mode under it. For "did it help": the verdict first, then fixed, broken and what the numbers can't show.

Where each number and claim comes from, and where the experts disagree: [references/sources.md](references/sources.md).
