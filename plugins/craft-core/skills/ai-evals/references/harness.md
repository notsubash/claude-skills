# The harness: running evals you can believe

Use the project's test runner or eval tool if it has one. Otherwise a short script does it. Either way, it has to get these right.

## One row per trial

Write each result as it finishes, so a crash loses nothing and a re-run does only what's missing:

`id, trial, input, output, trace, end_state, <mode columns>, outcome_reason, model, prompt_version, commit, cases_version, tokens, cost, latency_ms, cached`

**Generate once, grade many times.** Keep outputs apart from grades. When a judge or rubric changes, re-grade the saved outputs of *both* versions without paying to generate them again.

## Four outcomes, not two

| Outcome | Example | Counts as |
|---|---|---|
| Pass / fail | The check decided | A verdict |
| Hit a limit | Out of turns, tokens or time | Usually FAIL for the app, with the reason kept |
| Broke | API error, sandbox died, judge output unparsable | `ERROR`: no verdict. Never a pass, never silently dropped |
| Refused | The model or a filter declined | Its own reason. Whether it's right depends on the case |

Retry only transient errors, a set number of times, and log that you did. Set an error limit (say 5%); above it the run is void, not "slightly lower".

## Independent trials

- **Caching is the classic bug.** A cache keyed on prompt and settings returns the same answer for every trial, so five trials look perfectly consistent. Put the trial number in the key, or turn the cache off for measured runs.
- Fresh state per trial: database, files, memory, conversation.
- Run versions A and B interleaved, not A today and B tomorrow. Providers and load change.
- Limit parallel calls to what the provider and the machine take without errors, and the same for both versions.
- Pin dated model versions, not aliases. Same temperature, limits and tools as production; lowering the temperature to steady the score measures a different app.

## How many cases?

For a before/after comparison on the same cases, to have an 80% chance of seeing a real effect (exact McNemar, p < 0.05):

| The change fixes | and breaks | Cases needed, about |
|---|---|---|
| 20% of cases | 2% | 55 |
| 16% | 0% | 50 |
| 10% | 0% | 80 |
| 10% | 2% | 155 |
| 5% | 0% | 160 |
| 5% | 1% | 310 |

- **Small sets are fine early**, when changes are big. Choose cases where failure is likely, and you need fewer.
- **Zero failures isn't zero risk.** The true rate could still be about 3 divided by the number of cases: 0 of 100 allows 3%.
- **More trials don't replace more cases.** Trials show how steady the app is on these cases; only new cases show how it does on others. Ten rewordings of one question are close to one case, so count and report the groups.
- **Hold some cases back** if you'll iterate a lot or use a prompt optimizer. Tune on one part, then report on the part you never looked at.

## Check the harness itself

1. Feed each check a known-good and a known-bad output. Wrong answer? Fix the check first.
2. Run three cases end to end and read everything that was saved.
3. Run the same version against itself. The "differences" you see are your noise.
4. Compare a hand count with the reported total.

## Cost

Calls = cases × trials × versions × (steps per case + judges). Work it out before the run, set a cap, and start with ten cases. Save by grading with code first, using cheaper judges once validated, and batch pricing for runs that aren't urgent.

## Changing models

A new model behind the same prompt is a new app. One team lost 10% on intent classification from a minor version bump; another gained from the same one.

1. Run the current prompt on both models, same cases. That's the honest first comparison.
2. Give the new model a fair try: adapt the prompt on your tuning cases, then compare on held-back ones.
3. Compare per failure mode, plus p50 and p95 latency, and **cost per successful task**, not per token. A cheap model that retries or fails isn't cheap.
4. Re-read traces. New models fail in new ways, so your list of failure modes may be missing one.
5. Re-validate any judge whose model changed. Don't change app and judge at once.
6. Send a small share of real traffic, or run it in shadow, with a way back.

Choosing among several: drop those that miss a hard limit (safety, latency, cost), then take the cheapest that's no worse on the modes you care about. A public benchmark tells you what to try, not what to pick.
