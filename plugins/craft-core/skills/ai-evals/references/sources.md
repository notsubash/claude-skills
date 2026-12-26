# Sources

Read in December 2026; for the longest papers, some later sections only in summary. Check the live page before quoting a number to someone. The sample-size table in harness.md was computed for this skill, not taken from a source.

## Start here

| Source | Good for |
|---|---|
| [AI Evals FAQ](https://hamel.dev/blog/posts/evals-faq/), Hamel Husain and Shreya Shankar | Error analysis, binary labels, sample sizes, what not to hand to an LLM |
| [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), Anthropic | Tasks, trials and graders; outcome vs path; pass@k and pass^k; capability vs regression |
| [Product evals in three simple steps](https://eugeneyan.com/writing/product-evals/), Eugene Yan | Labels → aligned judge → harness; how sample size limits what you can claim |
| [evals-skills](https://github.com/ai-evals-course/evals-skills), Shankar and Husain, Apache-2.0 | A deeper set of single-purpose skills: error discovery, judge prompts, validation, RAG |
| [Evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices), OpenAI | What to test for single-turn, workflow, agent and multi-agent designs |
| [Define success criteria](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests), Anthropic | Measurable criteria; choosing a grading method |

## Go deeper

| Source | Good for |
|---|---|
| [How to Correctly Report LLM-as-a-Judge Evaluations](https://arxiv.org/abs/2511.21140), Lee et al. | The corrected rate and interval in `eval-stats.mjs judge --flagged` |
| [Adding Error Bars to Evals](https://arxiv.org/abs/2411.00640), Miller | Paired comparisons, repeated samples, power: about 1,000 questions to detect a 3-point difference in its example |
| [Evaluating LLM-evaluators](https://eugeneyan.com/writing/llm-evaluators/), Eugene Yan | Survey of judge papers and biases |
| [Judging LLM-as-a-Judge](https://arxiv.org/abs/2306.05685), Zheng et al. (via the survey above) | Position, length and self-preference bias |
| [Who Validates the Validators?](https://arxiv.org/abs/2404.12272), Shankar et al. | Criteria drift: people work out their criteria *by* grading, which is why the rubric comes after reading |
| [Catching One in Five](https://arxiv.org/abs/2606.10315), Zhang et al. | One deployed agent whose judge missed most confirmed failures: wrong scope, no category, verdicts not wired to the gate |
| [τ-bench](https://arxiv.org/abs/2406.12045), Yao et al. | Grading by final database state; pass^k |
| [Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657), Cemri et al. | The MAST failure list |
| [Infrastructure noise](https://www.anthropic.com/engineering/infrastructure-noise), Anthropic | Up to 6 points on Terminal-Bench 2.0 from resource limits alone |
| [Creating an LLM judge](https://hamel.dev/blog/posts/llm-judge/) and [Field guide](https://hamel.dev/blog/posts/field-guide/), Hamel Husain | Expert critiques as judge examples; reading tools; working with domain experts |
| [Task-specific LLM evals](https://eugeneyan.com/writing/evals/), Eugene Yan | Metrics for classification, summaries, translation, copyright, toxicity |
| [What we learned from a year of building with LLMs](https://applied-llms.org/) | Pinning and migrating models, daily log reading, the "intern test" |
| [Writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents), Anthropic | Held-out sets when optimizing tools; what to log for agents |
| [AgentDojo](https://arxiv.org/abs/2406.13352), Debenedetti et al. | Prompt injection: usefulness with and without attack, attack success, state checks instead of judges |
| [XSTest](https://arxiv.org/abs/2308.01263), Röttger et al. | Over-refusal: safe prompts paired with near-identical unsafe ones |
| [OWASP Top 10 for LLM Applications 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/) | Checklist of what can go wrong |
| [promptfoo red teaming](https://www.promptfoo.dev/docs/red-team/) | Attack types and delivery methods for RAG and agents |
| [There Are Only 6 RAG Evals](https://jxnl.co/writing/2025/05/19/there-are-only-6-rag-evals/), Jason Liu | Every question/context/answer check, in priority order |
| [Inspect](https://inspect.aisi.org.uk/), UK AI Security Institute | Open-source framework for model and agent evals. Its [errors](https://inspect.aisi.org.uk/handling-errors.html), [limits](https://inspect.aisi.org.uk/setting-limits.html) and [caching](https://inspect.aisi.org.uk/caching.html) pages shaped the harness rules here |

Books and courses named in the guide this skill started from, not read for it: *AI Engineering* (Chip Huyen), *Evals for AI Engineers* (Husain and Shankar), *A Common-Sense Guide to AI Engineering* (Jay Wengrow), and *Evaluating and Improving Agentic Applications* (DeepLearning.AI and Arize).

## Where they disagree, and what this skill does

| Question | Positions | Here |
|---|---|---|
| What's "positive" in TPR? | The evals FAQ: the failure. Many guides and the evals-skills validator: PASS | Say "failures caught" and "good ones passed" |
| How many labels per judge? | FAQ: 100 to 200, with 30 to 50 of each label in both dev and test. Yan: 200+ with 50 to 100 failures. evals-skills: about 100 | 100 to 200; the count of *failures* is what matters |
| What kappa is enough? | Yan's product post: 0.4 to 0.6 is substantial. Common convention: 0.6 acceptable, 0.8 strong | 0.6, because checks are built on these labels |
| Judge with the app's own model? | FAQ: usually fine. Anthropic's docs: better to use another | Another family if it's easy; validation decides |
| Is a true claim missing from the context a failure? | Strict groundedness: yes. Some built-in templates: no | A product decision, written in the rubric |
| Write evals before building? | FAQ: generally no, except known hard limits. Anthropic: yes for planned capabilities | Hard limits and chosen capabilities first; the rest from reading traces |
| Rating scales? | Some vendor docs use 1 to 5. FAQ and Yan: binary | Binary |
