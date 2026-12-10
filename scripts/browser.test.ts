import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseBrowserCommand, resolveBrowserScenarioPath } from "./browser";

test("inspection defaults and overrides are explicit", () => {
  // Arrange
  const args = [
    "inspect",
    "--path",
    "/playground/home?q=1#part",
    "--width",
    "390",
    "--height",
    "844",
    "--port",
    "3001",
    "--scenario",
    "tmp/browser/scenarios/check.ts",
    "--trace",
  ];

  // Act
  const defaults = parseBrowserCommand(["inspect"]);
  const overrides = parseBrowserCommand(args);

  // Assert
  expect(defaults).toEqual({
    command: "inspect",
    path: "/playground/",
    width: 1440,
    height: 900,
    port: 3000,
    scenario: undefined,
    trace: false,
  });
  expect(overrides).toEqual({
    command: "inspect",
    path: "/playground/home?q=1#part",
    width: 390,
    height: 844,
    port: 3001,
    scenario: "tmp/browser/scenarios/check.ts",
    trace: true,
  });
});

test("installation supports dry-run without inspection options", () => {
  // Arrange
  const args = ["install", "--dry-run"];

  // Act
  const command = parseBrowserCommand(args);

  // Assert
  expect(command).toEqual({ command: "install", dryRun: true });
  expect(() =>
    parseBrowserCommand(["install", "--scenario", "tmp/x.ts"]),
  ).toThrow();
});

test("the installer uses project-local storage regardless of the caller's environment", async () => {
  // Arrange
  const projectRoot = resolve(import.meta.dirname, "..");

  // Act
  const child = Bun.spawn(
    [
      process.execPath,
      join(import.meta.dirname, "browser.ts"),
      "install",
      "--dry-run",
    ],
    {
      env: {
        ...Bun.env,
        PLAYWRIGHT_BROWSERS_PATH: "/not-the-project-cache",
      },
      stdout: "pipe",
      stderr: "inherit",
    },
  );
  const output = await new Response(child.stdout).text();
  const exitCode = await child.exited;

  // Assert
  expect(exitCode).toBe(0);
  expect(output).toContain(join(projectRoot, "tmp", "playwright-browsers"));
  expect(output).not.toContain("/not-the-project-cache");
});

// Arrange
test.each(
  [
    ["inspect", "--width", "0"],
    ["inspect", "--height", "1.5"],
    ["inspect", "--width", "NaN"],
    ["inspect", "--port", "65536"],
    ["inspect", "--path", "https://other.test/"],
    ["inspect", "--path", "//other.test/"],
    ["inspect", "--path", "//localhost/"],
    ["inspect", "--path", "/\\localhost/"],
    ["inspect", "--path", "/\t/localhost/"],
    ["inspect", "--unknown"],
    ["unknown"],
  ].map((args) => ({ args })),
)("rejects invalid browser arguments: $args", (row) => {
  // Act & Assert
  expect(() => parseBrowserCommand(row.args)).toThrow();
});

test("scenario paths stay in tmp, including after resolving symlinks", async () => {
  // Arrange
  const projectRoot = resolve(import.meta.dirname, "..");
  const temporaryRoot = join(projectRoot, "tmp", "browser");
  await mkdir(temporaryRoot, { recursive: true });

  const directory = await mkdtemp(join(temporaryRoot, "browser-paths-"));
  const scenarioPath = join(directory, "scenario.ts");
  const outsidePath = join(projectRoot, "README.md");
  const linkPath = join(directory, "outside.ts");
  await Bun.write(scenarioPath, "export default async () => {};\n");
  await symlink(outsidePath, linkPath);

  try {
    // Act
    const resolved = await resolveBrowserScenarioPath(scenarioPath);

    // Assert
    expect(resolved).toBe(scenarioPath);
    await expect(resolveBrowserScenarioPath(outsidePath)).rejects.toThrow(
      "tmp/",
    );
    await expect(resolveBrowserScenarioPath(linkPath)).rejects.toThrow("tmp/");
  } finally {
    await rm(directory, { recursive: true });
  }
});
