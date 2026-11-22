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

Tests use `bun:test` and run sequentially within each file. Do not enable `test.concurrent` or `--concurrent` for tests sharing React/browser globals. File-level parallelism is not enabled until isolation is verified. Kana logic, service infrastructure, and React context lookup tests run without a DOM. Context tests use the installed `react-dom/server` renderer; they do not verify client effects or establish concurrent DOM isolation.

## App services

`src/app/services/ServiceRegistry.ts` is a small class-keyed dictionary. Callers construct instances explicitly; registration never invokes constructors or auto-wires dependencies. Keys are class references, including abstract classes, rather than names.

`BrowserEnvironment` holds an injected structural `WindowLike` reference. Its location, history, scroll, and listener contracts accept a real browser window or a small test fake. It does not read browser globals or install listeners during construction.

```tsx
const services = createAppServices(browser); // supplied WindowLike
// createAppServices explicitly registers a fresh BrowserEnvironment.
<ServiceProvider services={services}>
  <App />
</ServiceProvider>;

// Inside a component:
const browserEnvironment = useService(BrowserEnvironment);
```

The provider exposes the supplied registry without creating or disposing it. Nested providers are rejected, even when they supply the same registry. `useService(ClassKey)` only looks up an instance; notification subscriptions are separate. Missing providers, missing keys, duplicate registration, and access to disposed registries throw.

`src/program.tsx` creates the registry from the browser window outside React rendering and mounts the app directly. Its Vite hot-disposal callback only unmounts the React root.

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

`createWindowFake` is a minimal fixture in `src/app/environment/WindowLike.testing.ts`, not a history/event emulator. Provider tests render their own trees with `renderToStaticMarkup`, without installing browser globals.

Registration borrows an instance unless given an explicit cleanup callback, such as `services.register(Service, instance, () => instance.dispose())`. Disposal runs callbacks once in reverse registration order, attempts all of them, and rethrows the first failure. To substitute a service, register a compatible fake under the original class key in a fresh registry.

This foundation isolates new service scopes, not the whole existing app. Legacy navigation, history patches, Japanese state, and other ambient browser access remain until their migration tasks.

## Production build

```sh
bun run version
bun run build
```

`version` writes Git commit metadata to `src/version.txt`; it does not bump the package version. The build runs native Bun type checking followed by the existing Vite build and produces `dist/`, including the GitHub Pages `404.html` fallback. GitHub Actions uses the same pinned Bun version and generates version metadata before building.

The only package scripts are `dev`, `build`, and `version`.
