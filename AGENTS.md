# Agent operating procedure

This file defines how work is agreed, authorized, verified, and reported. `.agents/rules/` defines how to perform individual activities; read the relevant rules before performing an activity:

- Writing code: [coding-style.md](.agents/rules/coding-style.md).
- Preparing or creating commits: [commits.md](.agents/rules/commits.md).
- Reviewing and improving the work process: [self-improvement.md](.agents/rules/self-improvement.md).

## Working agreement

- **Requests and reviews:** An explicit user request to implement a task, make changes or address review comments authorizes work within the stated scope; do not require a separate task or scope confirmation. Inspect current conditions and choose a focused implementation and verification approach. Questions and requests for analysis or proposals do not authorize implementation.
- **Scope boundaries:** Stay within the approved or directly requested scope. Seek approval for material scope changes, not ordinary implementation steps. Separate permission requirements—such as committing or publishing—still apply.
- Read applicable nested `AGENTS.md` files before editing within their scope. More specific instructions take precedence.
- Preserve existing user work, including staged and unrelated changes.
- Propose verified out-of-scope findings as follow-up tasks; do not silently fix or start them.
- Apply the process-review rule when friction arises and briefly before reporting task completion.
- Follow the setup and verification instructions in `README.md`. Report failed or skipped checks, remaining risks, and blockers. Do not substitute tooling or weaken checks merely to obtain a passing result.
- Commit only when explicitly requested; implementation authorization is not commit permission. Pushing, merging, amending commits, and rewriting history each require explicit permission.

After compaction, reread the applicable procedures before resuming work. Recover the current scope, constraints, approvals, and outstanding instructions from their authoritative records; use the summary as a navigation aid, not a replacement. Do not infer missing authorization from a summary.

## Documentation

Keep `docs/` focused on current behavior, architecture, and usage. Update explanations in place. Keep historical records and future work out of Git: use `records.local/` for audits, reviews, and migration history, and `.alta/tasks/` or `.alta/plans/` for proposed work. Keep disposable investigation artifacts in the temporary workspace.

## Temporary workspace

Use `tmp/agents/<session-id>/` under the repository root for agent scratchpads, temporary scripts, diagnostic output, and intermediate artifacts. If the host-provided scratchpad is inaccessible, use this location instead. Keep the current task instructions and decisions in a clearly named record, and reread it after compaction and before reporting completion.

Preserve existing contents and other sessions' files; do not perform blanket cleanup. Keep durable documentation, maintained scripts, and required deliverables in their appropriate project locations. Gitignored does not mean secure: do not store credentials or secrets here.

## Maintaining rules

Keep every file in `.agents/rules/` independent of any particular codebase. Do not reference project-specific names, source paths, features, dependencies, or migration plans. Invent standalone examples rather than copying or adapting code from the repository.
