import { mkdir, mkdtemp, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import type { Browser, BrowserContext, Page } from "playwright";

const PROJECT_ROOT = resolve(import.meta.dirname, "..");
const TEMP_ROOT = join(PROJECT_ROOT, "tmp");
const BROWSERS_PATH = join(TEMP_ROOT, "playwright-browsers");

export type BrowserScenario = (inspection: {
  page: Page;
  context: BrowserContext;
  baseURL: string;
  outputDir: string;
}) => void | Promise<void>;

export function parseBrowserCommand(args: string[]): BrowserCommand {
  const [command, ...options] = args;
  if (!command || command === "--help") return { command: "help" };

  if (command === "install") {
    const { values } = parseArgs({
      args: options,
      options: {
        help: { type: "boolean" },
        "dry-run": { type: "boolean" },
      },
    });

    return values.help
      ? { command: "help" }
      : { command, dryRun: values["dry-run"] ?? false };
  }

  if (command !== "inspect")
    throw new Error(`Unknown browser command: ${command}`);

  const { values } = parseArgs({
    args: options,
    options: {
      help: { type: "boolean" },
      path: { type: "string", default: "/playground/" },
      width: { type: "string", default: "1440" },
      height: { type: "string", default: "900" },
      port: { type: "string", default: "3000" },
      scenario: { type: "string" },
      trace: { type: "boolean" },
    },
  });
  if (values.help) return { command: "help" };

  const path = values.path;
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\t\r\n]/.test(path))
    throw new Error(
      "--path must be a local absolute path, not an external URL",
    );

  const port = parsePositiveInteger("port", values.port);
  if (port > 65535) throw new Error("--port must not exceed 65535");

  return {
    command,
    path,
    width: parsePositiveInteger("width", values.width),
    height: parsePositiveInteger("height", values.height),
    port,
    scenario: values.scenario,
    trace: values.trace ?? false,
  };
}

export async function resolveBrowserScenarioPath(
  path: string,
): Promise<string> {
  const scenarioPath = await realpath(resolve(PROJECT_ROOT, path));
  const temporaryPath = await realpath(TEMP_ROOT);
  const relativePath = relative(temporaryPath, scenarioPath);
  if (
    relativePath === ".." ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  )
    throw new Error(
      "Browser scenarios must stay under the ignored tmp/ directory",
    );

  return scenarioPath;
}

if (import.meta.main) {
  try {
    const command = parseBrowserCommand(Bun.argv.slice(2));
    Bun.env.PLAYWRIGHT_BROWSERS_PATH = BROWSERS_PATH;

    if (command.command === "install") await installBrowser(command.dryRun);
    else if (command.command === "inspect") await inspectBrowser(command);
    else
      console.log(
        [
          "bun run browser:install [--dry-run]",
          "bun run browser:inspect [--path /playground/] [--width 1440] [--height 900]",
          "  [--port 3000] [--scenario tmp/browser/scenarios/example.ts] [--trace]",
        ].join("\n"),
      );
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}

type BrowserCommand =
  | { command: "help" }
  | { command: "install"; dryRun: boolean }
  | {
      command: "inspect";
      path: string;
      width: number;
      height: number;
      port: number;
      scenario: string | undefined;
      trace: boolean;
    };

async function installBrowser(dryRun: boolean): Promise<void> {
  const cliPath = Bun.fileURLToPath(
    new URL("./cli.js", import.meta.resolve("playwright/package.json")),
  );
  const child = Bun.spawn(
    [
      process.execPath,
      cliPath,
      "install",
      "chromium",
      ...(dryRun ? ["--dry-run"] : []),
    ],
    {
      cwd: PROJECT_ROOT,
      env: { ...Bun.env, PLAYWRIGHT_BROWSERS_PATH: BROWSERS_PATH },
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  const exitCode = await child.exited;
  if (exitCode !== 0)
    throw new Error(`Browser installation failed (${exitCode})`);
}

async function inspectBrowser(
  options: Extract<BrowserCommand, { command: "inspect" }>,
): Promise<void> {
  let scenario: BrowserScenario | undefined;
  if (options.scenario) {
    const scenarioPath = await resolveBrowserScenarioPath(options.scenario);
    scenario = (await import(scenarioPath)).default;
    if (typeof scenario !== "function")
      throw new Error("A browser scenario must default-export a function");
  }

  const runsPath = join(TEMP_ROOT, "browser", "runs");
  await mkdir(runsPath, { recursive: true });

  const outputDir = await mkdtemp(join(runsPath, "inspect-"));
  console.log(`Browser artifacts: ${relative(PROJECT_ROOT, outputDir)}`);

  const events: { type: string; message: string }[] = [];
  const viewport = { width: options.width, height: options.height };
  const chromiumSandbox = Bun.env.BUBBLEWRAPPED !== "true";
  let browser: Browser | undefined;
  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let server: ReturnType<typeof Bun.serve> | undefined;
  let traceStarted = false;
  let errorMessage: string | undefined;
  let succeeded = false;

  try {
    const { default: app } = await import("../index.html");
    server = Bun.serve({
      hostname: "127.0.0.1",
      port: options.port,
      development: true,
      routes: { "/*": app },
    });

    const { chromium } = await import("playwright");
    browser = await chromium.launch({ headless: true, chromiumSandbox });
    context = await browser.newContext({
      baseURL: server.url.origin,
      viewport,
    });
    context.setDefaultTimeout(10_000);

    if (options.trace) {
      await context.tracing.start({ screenshots: true, snapshots: true });
      traceStarted = true;
    }

    page = await context.newPage();
    page.on("console", (message) =>
      events.push({ type: message.type(), message: message.text() }),
    );
    page.on("pageerror", (error) =>
      events.push({ type: "pageerror", message: error.stack ?? error.message }),
    );
    page.on("requestfailed", (request) =>
      events.push({
        type: "requestfailed",
        message: `${request.url()}: ${request.failure()?.errorText}`,
      }),
    );

    await page.goto(options.path);
    await page.getByRole("main").waitFor({ state: "visible" });

    if (scenario)
      await scenario({ page, context, baseURL: server.url.origin, outputDir });

    await page.screenshot({
      path: join(outputDir, "page.png"),
      fullPage: true,
    });
    succeeded = true;
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : String(error);
    if (page)
      try {
        await page.screenshot({
          path: join(outputDir, "failure.png"),
          timeout: 5000,
        });
      } catch (captureError) {
        console.error("Could not capture the failed page:", captureError);
      }

    throw error;
  } finally {
    try {
      await Bun.write(
        join(outputDir, "diagnostics.json"),
        JSON.stringify(
          {
            status: succeeded ? "passed" : "failed",
            path: options.path,
            viewport,
            chromiumSandbox,
            error: errorMessage,
            events,
          },
          null,
          2,
        ),
      );
      if (traceStarted)
        await context!.tracing.stop({ path: join(outputDir, "trace.zip") });
    } finally {
      try {
        await browser?.close();
      } finally {
        server?.stop(true);
      }
    }
  }
}

function parsePositiveInteger(name: string, value: string): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0)
    throw new Error(`--${name} must be a positive integer`);

  return number;
}
