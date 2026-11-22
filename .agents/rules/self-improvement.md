# Self-improvement and process review

Review how work was approached, not just whether the result is correct. Seek a more effective route to the same outcome without weakening correctness, verification, or safety. This complements rather than replaces review of the work itself.

## When to review

- During work, when an approach causes meaningful avoidable cost, repeats a mistake, or encourages a poor pattern.
- Briefly before task completion, even if nothing visibly went wrong. A successful result can hide an inefficient process.
- In more depth when requested or when the same friction keeps recurring.

Keep the routine review proportional. Use evidence already available; do not start another turn, launch agents, or reread the whole history merely to complete a ritual. A quick check may produce no finding. Do not manufacture one.

## Review questions

- **Patterns:** did existing code become an unquestioned template? Check it against current requirements and agreed standards rather than extending its weaknesses. Unfamiliar complexity is not necessarily bad code.
- **Discovery:** was information hard to locate? Were known indexes overlooked or searches repeatedly broader than necessary?
- **Context and output:** were large or already-available files and results reread unnecessarily? Would targeted excerpts, shorter output, or less repetitive writing have sufficed?
- **Mechanical work and scripts:** could repetitive work have used an existing tool or simple automation? Where agent-authored commands or scripts were used, were they necessary, no more complex than required, and reliable about reporting failures?
- **Feedback loops:** did retries produce new information about the cause? Treat permission, trust, and security refusals as stop-and-report conditions, not ordinary tooling friction. Do not route around a refusal without explicit user authorization. For other environment failures, diagnose the maintained workflow before choosing a remedy rather than repeating equivalent calls.
- **Review close-out:** before requesting another review, distinguish local corrections from general principles in the feedback. Inspect the relevant changed callsites and affected guidance/examples, and reconcile their application within the approved scope. Keep this check bounded to the changed work; do not expand it into a repository-wide audit or turn an individual incident into a rule.
- **Coordination:** did sequential calls, delegation, waiting, or repeated approval requests add avoidable overhead relative to the task's size and dependencies?

## From a finding to prevention

1. **Establish evidence:** identify the action and observed cost or risk. Separate observations from suspected causes; never invent token costs, elapsed time, or savings.
2. **Find the cause:** identify what made the approach tempting or difficult to avoid. Distinguish execution mistakes, missing information, tool or environment limitations, and interactions between them. Verify behavior before calling something a defect. "Be more careful" is insufficient.
3. **Compare alternatives fairly:** explain what could have worked better using information available at the time. An unsuccessful search or reasonable experiment is not automatically waste. Treat alternatives as candidates for improving the maintained workflow, not implicit permission to use a different execution path. Include setup and maintenance costs in the comparison.
4. **Choose durable prevention:** prefer the smallest effective remedy: correct misconfiguration, improve discoverability or ownership, correct a shared pattern, target a query, reuse a tool, add a mechanical check, or automate repeated work. Integrate an agreed remedy into the appropriate configuration, tooling, or documentation so future sessions can use the supported workflow. Verify the normal commands in a fresh execution context without session-specific overrides. A temporary workaround needs explicit agreement and a condition for its removal; success in one session is not the completion criterion. Check whether an existing capability already addresses the problem before adding a wrapper, cache, workaround, or new instruction. Add a rule only when guidance is the appropriate remedy, checking existing rules first.

   Prefer existing tools and reusable scripts over repeatedly rebuilding the same commands. When a recurring need is evident, turn proven task-specific automation into a small, discoverable script with clear inputs, useful output, and reliable failure reporting. Keep one-off work disposable unless reuse would justify the maintenance cost.

5. **Respect scope:** improve the current approach within the approved task; propose prevention outside that scope for approval. This review grants no additional permissions. Correct work in progress rather than only recording a lesson for later.

## Notify the user

Report process-review findings only when there is a concrete action we can take or propose to prevent or alleviate the problem. Omit inefficiencies with no practical remedy. Do not repeat known findings without new actionable information. This filter does not suppress required disclosure of blockers, failed checks, or safety risks.

Notify promptly when an actionable finding materially changes the approach or blocks progress; otherwise include a concise notice in the final report:

- **Observation:** what happened and the supporting evidence.
- **Cause:** why it happened, marking uncertainty.
- **Prevention:** a specific change, expected benefit, and meaningful tradeoffs.
- **Status:** what improved within scope and what needs a separate decision.

Use the established follow-up process for verified out-of-scope work, checking for existing proposals. Do not bury actionable findings in private notes.

Keep agreed conventions in their relevant rules files. This document defines the process, not a growing diary of incidents or speculative lessons.

## Deeper reviews and automation

A deeper review examines a bounded task or segment using relevant decisions and tool activity. Identify avoidable detours, compare alternatives, and prioritize concrete improvements. It is not another code review or a reason to collect excessive transcripts. State evidence gaps; self-review cannot guarantee finding every inefficiency.

A skill can provide an on-demand entry point. A hook can flag measurable patterns or remind an agent to review, but cannot judge whether an approach was justified without context. Both should reference this procedure rather than duplicate it.

Introduce automation only when benefits warrant its overhead and maintenance. Require bounded triggers, a stopping condition, and protection against repeatedly reviewing the review itself. Follow the operating agreement before adding skills, hooks, settings, or other persistent automation.
