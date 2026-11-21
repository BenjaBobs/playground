# Playground

A collection of small browser apps. Japanese reference pages and kana typing practice are the current area; the playground is not limited to Japanese.

## Development

Use Bun **1.4.5**, pinned in `.bun-version` and `package.json`.

```sh
bun install --frozen-lockfile
bun run dev
```

The app currently uses Vite and is served under `/playground/`. Moving the development server and bundler to Bun is a separate migration.

## Checks

Use Bun's native tools directly; there are no package scripts wrapping them:

```sh
bun fmt --check
bun check
bun test
```

Run `bun fmt` to apply formatting. `bun check` checks application code, the Vite configuration, and tests through the TypeScript project references.

Linting is temporarily disabled: the installed Bun version's native `lint` command does not work. No replacement linter is installed. Formatting and type checking are not substitutes for linting.

Place test files beside their implementation, using names such as `kana-utils.test.ts` or `Component.test.tsx`. Bun scans the project normally; `bunfig.toml` excludes only the local reference prototypes in `tmp/`. Adopted prototype tests belong beside the modules they test. Colocated tests are checked separately from browser application code so Bun's test types do not become ambient application types.

Tests use `bun:test` and run sequentially within each file. Do not enable `test.concurrent` or `--concurrent` for tests sharing React/browser globals. File-level parallelism is not enabled until isolation is verified. The current baseline tests exercise kana logic without a DOM.

## Production build

```sh
bun run version
bun run build
```

`version` writes Git commit metadata to `src/version.txt`; it does not bump the package version. The build runs native Bun type checking followed by the existing Vite build and produces `dist/`, including the GitHub Pages `404.html` fallback. GitHub Actions uses the same pinned Bun version and generates version metadata before building.

The only package scripts are `dev`, `build`, and `version`.
