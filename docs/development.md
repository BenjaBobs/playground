# Development

See the [README](../README.md) for setup and the standard check/build commands. Source paths below are relative to the repository root.

## Toolchain

Use Bun **1.4.5**, pinned in `.bun-version` and `package.json`.

The app uses Bun's native HTML development server at `http://localhost:3000/playground/`. A single HTML entry provides the SPA fallback for direct deep links. Bun handles TypeScript/JSX, `@src` aliases from `tsconfig.json`, CSS/assets, and development updates (including React Fast Refresh). To choose another port, use `bun run dev --port 3001`.

## Checks and tests

Use Bun's native tools directly; there are no package scripts wrapping them. Run `bun fmt` to apply formatting. `bun check` checks application code, tests and tooling through the TypeScript project references. Browser declarations use Bun's client HMR types and local CSS/text module declarations without importing the full server/test globals into application code.

The project has no linter or lint script.

Place test files beside their implementation, using names such as `kana-utils.test.ts` or `Component.test.tsx`. Bun scans the project normally; `bunfig.toml` excludes only the local reference prototypes in `tmp/`. Adopted prototype tests belong beside the modules they test. Colocated tests, `*.testing.ts`/`*.testing.tsx` fixtures, and shared `src/testing/` helpers are checked separately from browser application code so Bun's test types and the DOM harness's Node types do not become ambient application types.

`bunfig.toml` preloads `src/utils/extensions.ts` before tests. This explicit-import entrypoint is also imported by `program.tsx`, so tests and the application use the same prototype patches, including the String trim overrides with custom arguments and space-only defaults. Keep patch modules in `src/utils/extensions/` and add their imports to the shared entrypoint.

Tests use `bun:test` and run sequentially within each file. Do not enable `test.concurrent` or `--concurrent` for tests sharing React/browser globals. File-level parallelism is disabled. Kana logic, service infrastructure, and React context lookup tests run without a DOM. Context tests use the installed `react-dom/server` renderer; they do not verify client effects or establish concurrent DOM isolation. DOM tests use `runWithReactDom` from `src/testing/runWithReactDom.testing.ts`, which supplies React DOM with the test-only `happy-dom` dependency. It creates a window and root per call, awaits the test callback, unmounts in `finally`, awaits `window.happyDOM.close()`, and restores the temporary globals. These tests remain sequential; restoring globals does not make concurrent React rendering safe.

## Browser inspection

Playwright is an optional browser workbench, separate from the Bun test suite. Only its launcher and launcher tests are maintained in Git. Put exploratory scenarios under `tmp/browser/scenarios/`; `tmp/` is already ignored by Git and Bun test discovery. Do not commit individual investigations or screenshot baselines.

```sh
bun run browser:install --dry-run
bun run browser:install
bun run browser:inspect --path /playground/home --width 1440 --height 900
bun run browser:inspect --scenario tmp/browser/scenarios/check.ts --trace
```

The launcher sets an absolute `PLAYWRIGHT_BROWSERS_PATH` under `tmp/playwright-browsers` for both installation and inspection. Installation downloads only Chromium and its supporting binaries; it does not install system packages. Browser updates follow the pinned Playwright dependency, so rerun installation after upgrading it.

Inspection starts a Bun HTML development server bound to `127.0.0.1:3000` in the same process tree as Chromium, then opens a fresh browser context. Stop any existing server on that port or choose `--port 3001`; the launcher never reuses or terminates an existing server.

Chromium's internal sandbox is enabled by default. When `BUBBLEWRAPPED` is exactly `true`, the launcher disables only Chromium's internal sandbox and relies on the existing outer bubblewrap confinement. This is an explicit host/operator declaration, not sandbox detection: set it only for an authorized, already-confined local inspection. Other values, including `TRUE` and `1`, keep Chromium's sandbox enabled. The launcher records `chromiumSandbox` in `diagnostics.json`; it never retries with weaker settings or switches to a host browser.

A scenario must default-export a function receiving `{ page, context, baseURL, outputDir }`, optionally typed with `BrowserScenario` from `scripts/browser.ts`. The page initially shows `--path` (default `/playground/`), with its main region visible. Use Playwright locators for interactions and readiness, throw when an expectation fails, and save intermediate screenshots inside `outputDir`. The default viewport is 1440×900; override it with `--width` and `--height`. Scenarios are trusted local code, not an additional security boundary; their resolved paths, including symlink targets, must remain under `tmp/`.

Each inspection prints a unique directory under `tmp/browser/runs/`. It saves a final `page.png` on success, a best-effort `failure.png` on failure, and `diagnostics.json` with the requested viewport, outcome and browser console/page/request errors. `--trace` also saves `trace.zip`. Console events are recorded for inspection, not automatically treated as assertion failures. The browser and owned server close in `finally`, including when the scenario throws.

Inspect the actual screenshots, rerun the same scenario after a fix, and report the routes, viewports and interactions checked. Keep investigations temporary; promote a regression into maintained tests only when it protects a meaningful gap at the appropriate layer. These artifacts are not secure storage: do not use production credentials or save secrets in scenarios, screenshots or traces.

Sandbox policy still applies. Browser installation needs approved access to the download hosts shown by `--dry-run`; live inspection needs sandbox-local browser/server connectivity, browser OS libraries and either support for Chromium's internal sandbox or the authorized bubblewrap mode above. Do not work around a refusal by changing proxies, running outside the sandbox or silently installing system dependencies. `--dry-run` lists the exact download URLs and installation directories without downloading.

## Production build

```sh
bun run version
bun run build
```

`version` writes Git commit metadata to `src/version.txt`; it does not bump the package version. Bun's native text loader inlines this file into the app. The build runs native Bun type checking, clears the generated `dist/` directory, and bundles `index.html` in production mode. Emitted scripts, stylesheets and the favicon use absolute `/playground/` asset paths so they also resolve on direct nested URLs. `dist/404.html` copies the built entry for GitHub Pages' SPA fallback.

The Pages workflow uses the pinned Bun version and a frozen-lockfile install, then runs `bun fmt --check`, `bun check` and `bun test` before generating version metadata and building. A failed check prevents artifact upload and deployment. Pushes to `main` and manual workflow runs deploy the resulting `dist/`; the local commands above only generate metadata and build files.

Package scripts are `dev`, `build`, `version`, `browser:install` and `browser:inspect`. Live browser inspection is opt-in; the Pages workflow tests the launcher without downloading or launching a browser.
