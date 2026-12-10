# Playground

A collection of small browser apps. Japanese reference pages and kana typing practice are the current area; the playground is not limited to Japanese.

## Development

Use Bun **1.4.5**, pinned in `.bun-version` and `package.json`.

```sh
bun install --frozen-lockfile
bun run dev
```

The app uses Bun's native HTML development server at `http://localhost:3000/playground/`. A single HTML entry provides the SPA fallback for direct deep links. Bun handles TypeScript/JSX, `@src` aliases from `tsconfig.json`, CSS/assets, and development updates (including React Fast Refresh). To choose another port, use `bun run dev --port 3001`.

## Checks

Use Bun's native tools directly; there are no package scripts wrapping them:

```sh
bun fmt --check
bun check
bun test
```

Run `bun fmt` to apply formatting. `bun check` checks application code, tests and tooling through the TypeScript project references. Browser declarations use Bun's client HMR types and local CSS/text module declarations without importing the full server/test globals into application code.

Linting remains disabled: with Bun 1.4.5, `bun lint` reports `Script not found "lint"`. No replacement linter or lint script is installed. Formatting and type checking are not substitutes for linting.

Place test files beside their implementation, using names such as `kana-utils.test.ts` or `Component.test.tsx`. Bun scans the project normally; `bunfig.toml` excludes only the local reference prototypes in `tmp/`. Adopted prototype tests belong beside the modules they test. Colocated tests, `*.testing.ts`/`*.testing.tsx` fixtures, and shared `src/testing/` helpers are checked separately from browser application code so Bun's test types and the DOM harness's Node types do not become ambient application types.

`bunfig.toml` preloads `src/utils/extensions.ts` before tests. This explicit-import entrypoint is also imported by `program.tsx`, so tests and the application use the same prototype patches, including the String trim overrides with custom arguments and space-only defaults. Keep patch modules in `src/utils/extensions/` and add their imports to the shared entrypoint.

Tests use `bun:test` and run sequentially within each file. Do not enable `test.concurrent` or `--concurrent` for tests sharing React/browser globals. File-level parallelism is not enabled until isolation is verified. Kana logic, service infrastructure, and React context lookup tests run without a DOM. Context tests use the installed `react-dom/server` renderer; they do not verify client effects or establish concurrent DOM isolation. DOM tests use `runWithReactDom` from `src/testing/runWithReactDom.testing.ts`, which supplies React DOM with the test-only `happy-dom` dependency. It creates a window and root per call, awaits the test callback, unmounts in `finally`, awaits `window.happyDOM.close()`, and restores the temporary globals. These tests remain sequential; restoring globals does not make concurrent React rendering safe.

## Browser inspection

Playwright is an optional browser workbench, separate from the Bun test suite. Only its launcher and launcher tests are maintained in Git. Put exploratory scenarios under `tmp/browser/scenarios/`; `tmp/` is already ignored by Git and Bun test discovery. Do not commit individual investigations or screenshot baselines.

```sh
bun run browser:install --dry-run
bun run browser:install
bun run browser:inspect --path /playground/home --width 1440 --height 900
bun run browser:inspect --scenario tmp/browser/scenarios/check.ts --trace
```

The launcher sets an absolute `PLAYWRIGHT_BROWSERS_PATH` under `tmp/playwright-browsers` for both installation and inspection. Installation downloads only Chromium and its supporting binaries; it does not install system packages. Browser updates follow the pinned Playwright dependency, so rerun installation after upgrading it.

Inspection starts a Bun HTML development server bound to `127.0.0.1:3000` in the same process tree as Chromium, then opens a fresh browser context. Stop any existing server on that port or choose `--port 3001`; the launcher never reuses or terminates an existing server. It requests Chromium's internal sandbox as well as running within the command's outer sandbox, and does not retry with weaker settings or a host browser.

A scenario must default-export a function receiving `{ page, context, baseURL, outputDir }`, optionally typed with `BrowserScenario` from `scripts/browser.ts`. The page initially shows `--path` (default `/playground/`), with its main region visible. Use Playwright locators for interactions and readiness, throw when an expectation fails, and save intermediate screenshots inside `outputDir`. The default viewport is 1440×900; override it with `--width` and `--height`. Scenarios are trusted local code, not an additional security boundary; their resolved paths, including symlink targets, must remain under `tmp/`.

Each inspection prints a unique directory under `tmp/browser/runs/`. It saves a final `page.png` on success, a best-effort `failure.png` on failure, and `diagnostics.json` with the requested viewport, outcome and browser console/page/request errors. `--trace` also saves `trace.zip`. Console events are recorded for inspection, not automatically treated as assertion failures. The browser and owned server close in `finally`, including when the scenario throws.

Inspect the actual screenshots, rerun the same scenario after a fix, and report the routes, viewports and interactions checked. Keep investigations temporary; promote a regression into maintained tests only when it protects a meaningful gap at the appropriate layer. These artifacts are not secure storage: do not use production credentials or save secrets in scenarios, screenshots or traces.

Sandbox policy still applies. Browser installation needs approved access to the download hosts shown by `--dry-run`; live inspection needs sandbox-local browser/server connectivity, browser OS libraries and support for Chromium's internal sandbox. Do not work around a refusal by changing proxies, running outside the sandbox or silently installing system dependencies. `--dry-run` lists the exact download URLs and installation directories without downloading.

## Project structure

- `index.html` is Bun's HTML entry; `src/program.tsx` supplies production environments, creates app services and mounts React.
- `src/app/` owns environment contracts, service registration and the React service provider.
- `src/navigation/app-routes.tsx` composes feature routes; `src/navigation/system/` owns reusable routing and navigation behavior.
- `src/japanese/` owns the current Japanese area's routes, content, settings and exercises.
- `src/common/`, `src/shared/` and `src/utils/` hold reusable components, behavior and utilities rather than feature declarations.
- `src/testing/` holds shared DOM test infrastructure; feature tests and small fakes stay beside their implementations.
- `scripts/` holds the browser inspection launcher, not exploratory scenarios.

### Add an independent area

1. Put the area's components, React-free state, content and CSS in its own directory, such as `src/notes/`. Do not add its declarations to the Japanese area or reusable routing internals.
2. Declare a static subtree in `src/notes/notes-routes.tsx` with `createRouter(definition, "/playground/notes")`. Give its root `_meta.label` for the menu and `_render` or `_index` for its landing page. Compose it as `notes: notesRoutes` under `playground` in `src/navigation/app-routes.tsx`; the declared mount path must match that location. Use generated `_createLink()` paths with `Link` or `Redirect`, not manually assembled internal URLs.
3. Keep mutable state out of the static route graph. If the area needs app-owned shared state, construct its service explicitly in `createAppServices` with supplied environment dependencies and register it by its class key. Register cleanup for owned listeners or timers. Components retrieve it with `useService`; subscribe to notifications separately as described below. An area with only local component state needs no service registration.
4. Colocate core tests and exercise them without a DOM. For client effects, use the sequential DOM harness with a small route fixture and only the services the test needs, not the production registry. Use independent registries and environment fakes to verify that two app instances do not share mutable state.
5. Run the checks and production build documented here before review. Keep new URLs under `/playground/` so the existing Pages asset prefix and `404.html` fallback apply. Native-browser layout, deep-link serving and HMR still need separate browser verification.

## App services

`src/app/services/ServiceRegistry.ts` is a small class-keyed dictionary. Callers construct instances explicitly; registration never invokes constructors or auto-wires dependencies. Keys are class references, including abstract classes, rather than names.

`BrowserEnvironment` holds an injected structural `WindowLike` reference. Its location, history, anchor lookup, scroll, viewport width, and listener contracts accept a real browser window or a small test fake. It does not read browser globals or install listeners during construction.

```tsx
const services = createAppServices(browser, runtime); // supplied WindowLike and RuntimeEnvironment
// Registers fresh BrowserEnvironment, AddressBar, JapaneseSettings and KanaTyperGame instances,
// plus the supplied RuntimeEnvironment under its abstract class key.
// Registry disposal releases AddressBar listeners and the game timer.
<ServiceProvider services={services}>
  <App />
</ServiceProvider>;

// Inside a component:
const browserEnvironment = useService(BrowserEnvironment);
```

The provider exposes the supplied registry without creating or disposing it. Nested providers are rejected, even when they supply the same registry. `useService(ClassKey)` only looks up an instance; notification subscriptions are separate. Missing providers, missing keys, duplicate registration, and access to disposed registries throw. The opt-in `services.assertAllUsed()` throws for registrations not yet retrieved; use it for focused test registries, not as an unconditional production startup gate for areas that have not been visited.

`src/program.tsx` creates the registry from the browser window outside React rendering and renders `AppRouter` directly inside `React.StrictMode` and `ServiceProvider`. Its development-only Bun hot-disposal callback unmounts the React root and then disposes the registry, releasing AddressBar listeners, any active scroll ownership and the game timer.

Tests register only their needed services, not the production registry. Use a fresh registry per test and keep cleanup in `finally` so a failed assertion cannot skip it:

```ts
const services = new ServiceRegistry();
services.register(
  BrowserEnvironment,
  new BrowserEnvironment(createWindowFake()),
);
try {
  const environment = services.get(BrowserEnvironment);
  expect(environment.window.location.pathname).toBe("/playground/");
  services.assertAllUsed(); // optional: only successful lookups count
} finally {
  services.dispose();
}
```

`createWindowFake` in `src/app/environment/WindowLike.testing.ts` provides deterministic same-document history traversal, events, viewport resizing, and a scroll counter. It does not emulate browser layout or networking. Provider tests render their own trees with `renderToStaticMarkup`, without installing browser globals.

Registration borrows an instance unless given an explicit cleanup callback, such as `services.register(Service, instance, () => instance.dispose())`. Disposal runs callbacks once in reverse registration order, attempts all of them, and rethrows the first failure. To substitute a service, register a compatible fake under the original class key in a fresh registry.

Service scopes, navigation, Japanese settings, Kana Typer state, and shared viewport/animation helpers use explicitly supplied environments. `useDevices` subscribes to its injected window only while mounted and removes its resize listener on cleanup. `Link` uses the supplied runtime clock for its touch guard. Each `Animator` owns its animation collection; committed-ref effects create animations without polling, and its controls use the runtime scheduler. Unmounting cancels owned animations and timers, including during Strict Mode remounts.

Ambient browser, storage, clock, ID-generation and repeating-scheduler implementations are supplied at the production composition boundary in `program.tsx`. `RuntimeEnvironment.createId()` supplies fresh IDs across remounts; `createAppServices` passes an ID-generator callback to `AddressBar`, which reuses existing history IDs on remount, replace and traversal. The retained Array/String prototype patches and their shared preload remain intentional exceptions; `Array.random` still uses ambient randomness. Router declaration diagnostics also retain `console.warn`. DOM animations and layout use component-owned refs and their owning document/realm rather than ambient element constructors. Sequential happy-dom tests verify scope isolation and cleanup, not native-browser layout or animation timing.

`JapaneseSettings` in `src/japanese/japanese-settings.ts` is a React-free notifying service registered once per app. Its six boolean preferences default to true and persist only in memory for that app instance, including across page remounts. Setters publish actual changes and skip unchanged values. The settings card and each kana/grammar page that reads preferences use `useService(JapaneseSettings)` and `useNotifyRerender(settings)` directly, so updates do not depend on parent renders. Separate app registries have independent preferences.

`KanaTyperGame` in `src/japanese/exercises/kana-typer/KanaTyperGame.ts` is a React-free notifying service. `RuntimeEnvironment` supplies storage operations, a clock, a repeating scheduler with cancellation and randomness; only the production composition in `program.tsx` accesses their ambient implementations. `createAppServices` explicitly initializes the game once. The exercise and its settings reader subscribe separately.

The app owns the game so preferences and learned weights survive page navigation, including when persistence is disabled. Initialization creates an empty round and reads saved preferences once; it starts no timer. The page calls `reset()` on mount to begin a new round and `stop()` on unmount to cancel ticking. Registry disposal also calls `stop()`; it is idempotent, not a terminal object lifecycle. Focus belongs to React refs/effects, including timer completion and reset. Deterministic game tests and sequential happy-dom tests cover weighted draws, inputs, settings, scoring, focus, Strict Mode remounts and two app scopes sharing route content; they do not verify native-browser layout or CSS hint-animation timing.

Saved preferences retain the `kanaTyper` key, original field names (including `kanaLikelyhood`) and load-time weight normalization. Loading validates known fields over defaults and does not rewrite storage. Invalid/unknown selections and weights are discarded; an empty selection falls back to all kana. Numeric fields must be finite and within safe-number bounds, with nonnegative durations. Deliberate settings changes and submissions save, or remove the key when persistence is off; rendering and round resets do neither. Storage failures leave the exercise usable in memory. Apps with the same production storage still share the saved key, but not live state; tests supply independent stores.

## Explicit notifications

`src/utils/NotifyingClass.ts` is React-free. Subclasses mutate their own state and call protected `notifyChange()` to publish it. `__getRevision()` returns a stable publication counter, not a copy of the mutable instance. The reserved `__` prefix marks it as notification infrastructure metadata rather than domain state. The React adapter uses this counter as its external-store snapshot so it can detect published changes without comparing the unchanged mutable instance reference. `subscribe(onChange)` observes every publication and returns an idempotent unsubscribe function. Instances do not share subscriptions.

Reactivity uses explicit notifications, not an observer wrapper or automatic component reactivity transform. Components call `useNotifyRerender(instance)` from `src/utils/useNotifyRerender.ts` to observe all publications, or pass a selector such as `(state) => [state.count]`. The React adapter uses `useSyncExternalStore` with cached snapshots and handles changing instances and selectors. Selections compare array lengths and entries with `Object.is`, including `NaN` and signed zero. Comparison is shallow: select primitive values or replace object references when their contents change. Neither state mutation alone nor deep mutation of an unchanged selected object reference triggers a render.

The optional selector is also supported by direct `subscribe(onChange, selectValues)` calls. The notifier has no browser, service-registry, or React dependency; subscribing does not create or dispose its instance.

## Routing

`src/navigation/app-routes.tsx` composes the static application route graph. Japanese pages, settings controls and subtree redirects are declared as a static router with their feature in `src/japanese/japanese-routes.tsx`. Reusable matching, links, menu, scroll restoration and the AddressBar service live separately in `src/navigation/system/`. `AppRouter` explicitly subscribes to the registered AddressBar pathname and renders the shared read-only graph through `RouterProvider`. The menu, scroll owner, and page content are inside that provider. There is no Nav singleton, flattened sitemap enhancement, or interception of global History methods.

The core snapshots declarations and builds fresh runtime trees, including pathless groups. `createRouter(definition, mountPath)` creates an independently declared subtree with full typed links; the parent composes it at that exact path, checked both by types and at runtime. Composition rebuilds fresh nodes without mutating the subtree. Do not mutate completed trees or their borrowed metadata. Application instances may share the static graph because navigation, history and scroll state belong to their own services and mounted components, not the route declarations. Links are generated by `_createLink`, and `_bind` copies bound parameters. `LinkUrl` brands strings; it does not validate URL safety or destinations. Malformed parameter encoding is a failed match, handled by the nearest not-found renderer or provider fallback. Ancestor not-found results discard descendant active entries; a total no-match has an empty chain, while matched null content remains a match.

Existing page URLs and their casing remain unchanged under `/playground/`. The root/base index replaces the URL with `/playground/home`; Japanese and exercises indexes replace it with their kana and Kana Typer pages. These redirects preserve query/hash components and run after rendering. Systems and verbs keep their overview pages. Unknown URLs display a not-found page rather than redirecting to a first child.

AddressBar accepts an injected `WindowLike` and owns removable popstate/hashchange listeners. `setUrl` resolves full/relative URLs, while `setPath`, `setSearch`, and `setQueryParam` preserve unrelated URL parts. Writes default to push; pass `"replace"` to replace. Unchanged full URLs are no-ops and cross-origin writes throw. Subscribe separately from `useService(AddressBar)`; lookup alone does not subscribe. React search-parameter hooks remain deferred; the imperative search APIs do not provide a reactive hook.

History entry identity is stored in the reserved `__playgroundNavigation` namespace with an owner marker and entry ID. Ordinary record fields are preserved. Non-record state, including null and arrays, is retained as `__playgroundNavigation.applicationState`. An incompatible existing namespace throws rather than being overwritten. `__getNavigation()` exposes immutable navigation metadata for scroll restoration, not feature state.

Scroll positions belong to the mounted app and are bounded to 50 entries. Back/Forward restores the entry's saved position, or top if unavailable/evicted. A fresh push or replace starts at top even for a previously visited URL; a fresh fragment scrolls to its decoded target after DOM commit, falling back to top if absent or malformed. The scroll owner takes manual browser restoration and restores the previous mode on cleanup.

Navigation links use typed generated paths. Only unmodified primary clicks to in-app same-origin destinations are intercepted; prevented events, modifiers, other buttons, downloads, alternate targets and external/non-app destinations retain ordinary anchor behavior. Active links use segment boundaries and only the exact current page receives `aria-current="page"`.

Types enforce route declarations and generated-link parameters. System DOM tests use a small route fixture to exercise runtime redirects, unknown URLs, route CSS classes, menu interactions, history and scroll restoration, including independent service scopes sharing a graph. They include injected happy-dom Back/Forward traversal, but native browser layout, scrolling and Pages deep links still require real-browser verification.

## Production build

```sh
bun run version
bun run build
```

`version` writes Git commit metadata to `src/version.txt`; it does not bump the package version. Bun's native text loader inlines this file into the app. The build runs native Bun type checking, clears the generated `dist/` directory, and bundles `index.html` in production mode. Emitted scripts, stylesheets and the favicon use absolute `/playground/` asset paths so they also resolve on direct nested URLs. `dist/404.html` copies the built entry for GitHub Pages' SPA fallback.

The Pages workflow uses the pinned Bun version and a frozen-lockfile install, then runs `bun fmt --check`, `bun check` and `bun test` before generating version metadata and building. A failed check prevents artifact upload and deployment. Pushes to `main` and manual workflow runs deploy the resulting `dist/`; the local commands above only generate metadata and build files.

Package scripts are `dev`, `build`, `version`, `browser:install` and `browser:inspect`. Live browser inspection is opt-in; the Pages workflow tests the launcher without downloading or launching a browser.
