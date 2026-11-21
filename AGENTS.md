# Agent guidelines

## Working agreement

- Before starting a task, inspect current conditions, summarize the proposed scope, ask whether the user agrees or wants changes, and wait for approval.
- Stay within the approved scope. Ask again if a material change is needed; do not repeatedly request approval for ordinary steps within that scope.
- Read applicable nested `AGENTS.md` files before changing files in their directories. More specific instructions take precedence within their scope.

## Implementation

- Inspect relevant code, documentation, tests, configuration, and Git state before making changes.
- Prefer simple, explicit solutions and minimal dependencies. Reuse existing patterns where they fit; do not introduce frameworks or replace tooling without agreement.
- Preserve unrelated changes, staged work, experimental code, and generated artifacts. Never discard user work to obtain a clean worktree.
- Keep changes focused. Avoid unrelated refactoring and broad formatting unless they are part of the approved task.
- Fix problems at their cause, and remove code or documentation made obsolete by the change.
- Record verified out-of-scope problems as proposed follow-up tasks; do not silently fix or start them.
- Keep documentation aligned with implemented behavior, not planned migrations.

## Verification

- Follow the setup and verification instructions in `README.md`.
- Add or update tests for changed behavior. Run focused checks first, then broader checks as appropriate.
- Review the final diff, including new files, before reporting completion.
- Report failed or skipped checks, remaining risks, and blockers honestly. Do not substitute different tooling or weaken checks merely to obtain a passing result.

## Git

- Commit only when explicitly requested. Approval to start a task is not permission to commit it.
- Keep commits focused on the requested changes; do not mix in unrelated work.
- Before preparing or creating a commit, read and follow [.agents/rules/commits.md](.agents/rules/commits.md).
- Never push, merge, amend commits, or rewrite history unless explicitly requested.
