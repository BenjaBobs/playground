# Preparing commits

Read this guide before preparing or creating a commit. `AGENTS.md` defines when committing is permitted; this file describes how to prepare the requested commit.

## Inspect the current state

1. Run `git status --short` and check the current branch.
2. Inspect both `git diff` and `git diff --cached`. Read relevant untracked files separately; they do not appear in those diffs.
3. Distinguish the requested changes from pre-existing edits, staged work, prototypes, and generated files. Do not assume everything in the worktree belongs to the task.
4. If the requested commit's contents are unclear, agree on them with the user before staging. Do not unstage or discard unrelated work to simplify the commit.

## Group the changes

- Prefer one independently understandable change per commit, including the tests and documentation needed to explain and verify it.
- Separate broad mechanical formatting from functional or tooling changes where practical. A formatting commit should not hide behavior changes.
- Keep dependency manifest and lockfile changes together.
- Do not include experimental utilities or unrelated edits merely because they are present. Leave them for a separate, explicitly requested commit.
- Prefer coherent commits over arbitrary file-count or line-count limits. Do not split a change into commits that leave the project broken.

## Keep unmerged history coherent

Keep branches not yet merged into the integration branch organized around the finished result. Fold corrections, superseded approaches, and change/revert churn into the commits they belong to, rather than preserving the sequence of attempts. Keep independently useful changes separate, and ensure each commit stands on its own.

Rewrite history only with explicit authorization. Before rewriting, inspect whether the affected commits are shared or published, agree on the resulting commit groups, and record the original tip for recovery. Preserve intended changes, unrelated work, and attribution. Verify the final result and inspect each rewritten commit; do not rewrite the integration branch or publish the rewritten history without separate permission.

## Stage and verify

1. Stage explicit paths or selected hunks. Avoid blanket staging commands such as `git add .` or `git add -A`.
2. Review `git diff --cached --stat`, then the full `git diff --cached`, including new files and deletions. Ensure the index contains only the intended changes.
3. Run `git diff --cached --check` and the relevant verification from `README.md`. If verification depends on changes outside the commit, resolve that dependency before committing.
4. Recheck the user's latest commit instructions and any required review approval. If the approved content has changed, obtain approval again.

## Write the message

### Subject

Use `AREA: Short imperative description`, choosing the area that best represents the commit's main purpose.

| Prefix | Area                                 |
| ------ | ------------------------------------ |
| `CI`   | Pipelines and automation             |
| `CFG`  | Configuration and tooling            |
| `DOC`  | Documentation and agent instructions |
| `TEST` | Test-focused changes                 |
| `CORE` | Shared application infrastructure    |

- Choose the prefix by the commit's main purpose, not by every file it touches. Tests accompanying an infrastructure change still belong under `CORE`, not automatically `TEST`.
- Add prefixes when real areas emerge rather than defining a large taxonomy upfront.
- Describe the outcome, not a list of modified files.

### Body

- Omit the body when the subject says enough.
- Otherwise, use a few concise bullets summarizing meaningful changes and why decisions were made.
- Do not narrate implementation, enumerate files, or explain what the diff already makes obvious.
- Keep required attribution trailers in the final paragraph.

Example:

```text
CORE: Validate configuration before startup

- Reject invalid configuration before acquiring resources.
- Report which setting needs correction so callers can resolve failures.
```

## After committing

- Check `git status --short` and inspect the new commit's summary to confirm what was committed and what remains.
- Report the outcome and any remaining changes or verification gaps.
- Leave publishing and history changes to a separate explicit request, as required by `AGENTS.md`.
