# RAG, tools, conversations and multi-agent systems

Judge the whole result first. Then check the parts, to learn *where* it broke.

## RAG

**Retrieval first.** The model can't use what it wasn't given, and it will write a fluent answer anyway.

1. **Labeled set**: questions paired with the chunks that answer them. Quick way: for each chunk, have an LLM write questions only that chunk answers. Steer the style with real questions, drop filler, have a person skim them. Generated questions reuse the document's wording, so they make retrieval look better than it is; mix in real ones.
2. **Metrics**, per kind of question:

| Metric | Answers | Use for |
|---|---|---|
| Recall@k | Did the needed chunks make the top k? | First-stage retrieval. The one to watch |
| Precision@k | How much of the top k is relevant? | Reranking, noisy context |
| MRR | How high is the first relevant chunk? | Single-fact lookups |
| nDCG@k | Are better chunks ranked higher? | Graded relevance |

For questions that need several chunks, count success only when all of them are there. Set k to what the prompt actually receives.

3. **Then the answer**: is every claim supported by the context (groundedness)? Does it address the question? Does it say so when the docs don't cover it? For groundedness, split the answer into claims and check each. Decide whether true statements that aren't in the docs count as failures.

| Right chunks retrieved? | Grounded? | Answers it? | Look at |
|---|---|---|---|
| No | - | - | Chunking, query rewriting, index, filters |
| Yes | No | - | Prompt, or the model ignoring context |
| Yes | Yes | No | It used the wrong part, or misread the question |

Test questions the docs *can't* answer about as often as ones they can.

## Tool calls

Separate checks, because the fixes differ:

- **Right tool?** Including no tool when none is needed.
- **Right details?** Asked about order 123, looked up 124: the call succeeds and the answer is about someone else's order.
- **Real tool?** Every call is on the list of tools that exist; required arguments present, none invented, types right. Valid JSON can still hold wrong values.
- **Allowed?** Policy, permissions and approval before anything destructive.

## Agents: outcome and process, scored apart

- **Outcome**: check the end state in the database, file system or API, not the reply. "Your return is started" isn't a return record. Check too that the reply tells the user what they need, and that nothing else changed. A right end state is necessary, not sufficient: it can't show that the agent acted without asking first.
- **Process**: only the steps your policy requires (`lookup_before_return`), and whether each result was used correctly in the next step. Don't demand one exact sequence; there are usually several good paths.
- **Keep both numbers.** A return created without checking the 30-day window passes on outcome by luck. A run that did every step and still failed needs a different fix.
- **Efficiency**: steps, tokens, time, repeated calls. Cap the turns.
- **Partial credit** for multi-part tasks: report the parts as separate checks.

**Harness**
- Fresh state for every trial, nothing left behind (files, records, git history, caches). Shared state makes scores wrong in both directions.
- Same tools, limits and prompts as production. Fakes are for unit tests.
- CPU, memory and time limits change scores: one study saw 6 points on the same model. Fix and record them, and count infrastructure failures apart from agent failures.
- Try to pass each grader without doing the task. If you can, so will an agent.
- Zero passes over many trials: suspect the task or grader first. Write a reference solution that passes.

**Where it breaks**: for longer pipelines, count failures by *last step that worked* × *first step that failed*. The biggest cell is where to look.

## Conversations

1. One verdict for the whole conversation: did they get what they needed?
2. For failures, the first turn that went wrong.
3. Try to reproduce it in one turn. If it still fails, test it that way: cheaper, and easier to debug.

Watch across turns for **drift** (agrees to wait, then acts anyway), **lost context** (asks for the order number again) and **stale references** (acts on the item discussed earlier). A check that sees one turn can't find these, and can wrongly fail one: the lookup it says is missing happened four turns ago. Give each check the scope its question needs, and give a judge the same records the agent could see (the order, the cart), so it compares claims with facts instead of guessing from the chat.

| Way to test | Good for |
|---|---|
| **Replay** a real conversation up to the last turn, grade the next reply | Realism. Usually the first choice |
| **Scripted** user | Comparing versions: everyone gets the same messages |
| **Simulated** user (an LLM with a persona and a goal) | Exploring. More polite and patient than real people; read some to check it played its part |

## Several agents

- Check routing like a tool call: right agent, and the needed facts passed along.
- Check that the last agent verified the result against the original request, not just that it finished.
- Blame the first agent that went wrong, not the one that wrote the bad answer.
- Failure list to check yours against (MAST, 14 modes): *design* (ignores the task or its role, repeats steps, loses history, doesn't know when to stop), *between agents* (resets the conversation, doesn't ask, drifts off task, withholds information, ignores another agent, says one thing and does another), *verification* (stops early, checks nothing or not enough, checks wrongly).
- Keep a single-agent baseline. More agents have to beat it on the same cases to be worth their cost.
