# Self-improvement and process review

Review how work was approached, not just whether the result is correct. Identify friction, establish its cause, and propose how to prevent it in future work without weakening correctness, verification, or safety. This complements rather than replaces review of the work itself.

Restoring progress is not the same as preventing recurrence. A successful retry, authorized workaround, or completed task does not close a process finding when the underlying cause remains.

## When to review

- During work, when a tool or workflow blocks progress, needs an ad hoc workaround or user intervention, leaves intended verification incomplete, or causes meaningful avoidable cost.
- When results are truncated, information is repeatedly fetched, a mistake recurs, or the approach encourages a poor pattern.
- Briefly before task completion, even if nothing visibly went wrong. A successful result can hide an inefficient process.
- In more depth when requested or when the same friction keeps recurring.

Keep the review proportional: start with evidence already available and inspect only what is needed to establish the cause and assess prevention. Do not launch agents or reread the whole history merely to complete a ritual. Proportionality limits the investigation; it is not a reason to stop at a workaround or omit an actionable finding. A quick check may produce no finding; do not manufacture one.

## Review questions

- **Patterns:** did existing code become an unquestioned template? Check it against current requirements and agreed standards rather than extending its weaknesses. Unfamiliar complexity is not necessarily bad code.
- **Discovery:** was information hard to locate? Were known indexes overlooked or searches repeatedly broader than necessary?
- **Workflow support:** could the documented workflow perform the intended work in the actual environment? If it required an override, temporary script, or user-supplied workaround, determine whether the cause was configuration, missing capability, unclear guidance, or an execution mistake. Ask what would let the next session use a supported path without rediscovering the remedy.
- **Context and output:** were results truncated or large or already-available files reread unnecessarily? Inspect query breadth, requested ranges, result shape, and aggregate batch size. Prefer bounded reads and selective returns; batching calls does not justify returning all their output. Assess existing output controls before proposing another rule or tool.
- **Mechanical work and scripts:** could repetitive work have used an existing tool or simple automation? Where agent-authored commands or scripts were used, were they necessary, no more complex than required, and reliable about reporting failures?
- **Verification:** was an available, relevant check omitted or deferred until the user asked for it? Identify whether the cause was task sequencing, discovery, tooling, or permission, and what would make the check part of the normal workflow.
- **Feedback loops:** did retries produce new information about the cause? Treat permission, trust, and security refusals as stop-and-report conditions, not ordinary tooling friction. Do not route around a refusal without explicit user authorization. A refusal may still reveal a workflow gap worth proposing a safe remedy for; it does not authorize that remedy. For other environment failures, diagnose the maintained workflow before choosing a remedy rather than repeating equivalent calls.
- **Review close-out:** before requesting another review, distinguish local corrections from general principles in the feedback. Inspect the relevant changed callsites and affected guidance/examples, and reconcile their application within the approved scope. Keep this check bounded to the changed work; do not expand it into a repository-wide audit. Do not automatically turn an incident into a rule, but do assess whether it exposes a preventable gap.
- **Coordination:** did sequential calls, delegation, waiting, or repeated approval requests add avoidable overhead relative to the task's size and dependencies?

## From a finding to prevention

1. **Establish evidence:** identify the action and observed cost or risk. Separate observations from suspected causes; never invent token costs, elapsed time, or savings.
2. **Find the cause:** identify what made the approach tempting or difficult to avoid. Distinguish execution mistakes, missing information, tool or environment limitations, and interactions between them. Verify behavior before calling something a defect. "Be more careful," "read less," or "try another tool" is not a cause analysis. If the cause remains uncertain, state what is known and identify the smallest useful diagnostic step.
3. **Separate recovery from prevention:** record what restored progress and whether it removed the cause. If the remedy depends on session-specific knowledge, an override, or repeated user intervention, assess a supported alternative for future work.
4. **Compare remedies and choose prevention:** explain what could have worked better using information available at the time. An unsuccessful search or reasonable experiment is not automatically waste. Prefer the smallest effective remedy: use an existing capability correctly, correct misconfiguration, improve discoverability or ownership, change task sequencing or a shared pattern, add a mechanical check, or improve reusable tooling. Check existing capabilities and guidance before adding anything. Add a rule only when guidance addresses the cause; prefer a mechanical remedy when it would prevent the failure more reliably. Include setup and maintenance costs. A single incident can establish a concrete gap; recurrence is not required before proposing a justified remedy.

   Integrate an agreed remedy into the appropriate configuration, tooling, or documentation so future sessions can use the supported workflow. Verify the normal commands in a fresh execution context without session-specific overrides. A temporary workaround needs explicit agreement and a condition for its removal; label it as recovery, not durable prevention.

   Prefer existing tools and reusable scripts over repeatedly rebuilding the same commands. When reuse justifies its maintenance cost, turn proven task-specific automation into a small, discoverable script with clear inputs, useful output, and reliable failure reporting. Otherwise keep one-off work disposable.

5. **Respect scope:** correct the current approach within the approved task and implement authorized prevention. Propose verified out-of-scope prevention for approval through the established follow-up process; do not silently implement it or discard it because it is outside scope. This review grants no additional permissions.

## Notify the user

Proactively report findings with a concrete preventive action or a bounded diagnostic step needed to choose one. Do not wait for the user to request a process retrospective. A workaround succeeding, a remedy needing approval, or no additional rule being needed is not a reason to suppress a finding.

Omit speculative inefficiencies with no practical action. Do not repeat known findings without new actionable information. These filters limit noise; they do not replace cause analysis or suppress required disclosure of blockers, failed checks, or safety risks.

Notify promptly when an actionable finding materially changes the approach or blocks progress; otherwise include a concise notice in the final report:

- **Observation:** what happened and the supporting evidence.
- **Cause:** why it happened, marking uncertainty.
- **Recovery:** what restored progress, if anything, and what cause remains.
- **Prevention:** a specific proposed or implemented change, expected benefit, and meaningful tradeoffs; or the bounded investigation needed to select one.
- **Status:** what was verified, what is only a workaround, and what needs approval or separate work.

If no preventive change is justified, give the evidence-based reason when reporting the finding.

Use the established follow-up process for verified out-of-scope work, checking for existing proposals. Do not bury actionable findings in private notes.

Keep agreed conventions in their relevant rules files. This document defines the process, not a growing diary of incidents or speculative lessons.

## Deeper reviews and automation

A deeper review examines a bounded task or segment using relevant decisions and tool activity. Identify avoidable detours, compare alternatives, and prioritize concrete improvements. It is not another code review or a reason to collect excessive transcripts. State evidence gaps; self-review cannot guarantee finding every inefficiency.

A skill can provide an on-demand entry point. A hook can flag measurable patterns or remind an agent to review, but cannot judge whether an approach was justified without context. Both should reference this procedure rather than duplicate it.

Introduce automation only when benefits warrant its overhead and maintenance. Require bounded triggers, a stopping condition, and protection against repeatedly reviewing the review itself. Follow the operating agreement before adding skills, hooks, settings, or other persistent automation.
