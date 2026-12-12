# Playground

A collection of small browser apps. Japanese reference pages and kana typing practice are the current area; the playground is not limited to Japanese.

## Run locally

Use Bun **1.4.5**, pinned in `.bun-version` and `package.json`.

```sh
bun install --frozen-lockfile
bun run dev
```

Open `http://localhost:3000/playground/`.

## Check and build

```sh
bun fmt --check
bun check
bun test
bun run build
```

The production output is written to `dist/` for deployment under `/playground/`.

## Further reading

- [Development](docs/development.md): tooling, tests, browser inspection and deployment.
- [Architecture](docs/architecture.md): project structure, services, notifications and routing.
- [Floating windows](docs/floating-windows.md): behavior hosts, activation and presentation.
- [Layout primitives](docs/layout-primitives.md): JSX styling, responsive values and lifecycle.
