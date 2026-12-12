import { expect, test } from "bun:test";
import { flexProperties } from "../flex/flex";
import { gridProperties } from "../grid/Grid";
import {
  gridAlignmentProperties,
  resolveLayoutProps,
  type LayoutStyle,
} from "./layoutProps";

// Arrange
test.each([
  { file: "./layout.css", properties: gridAlignmentProperties },
  { file: "../flex/flex.css", properties: flexProperties },
  { file: "../grid/Grid.css", properties: gridProperties },
])("$file declares local chains for its layout properties", async (fixture) => {
  const stylesheet = await Bun.file(
    new URL(fixture.file, import.meta.url),
  ).text();
  const names = Object.keys(fixture.properties).filter(
    (name) =>
      fixture.properties === gridAlignmentProperties ||
      !(name in gridAlignmentProperties),
  );
  const props = Object.fromEntries(names.map((name) => [name, "auto"]));

  // Act
  const resolved = resolveLayoutProps(props, "fixture", fixture.properties);
  const markers = resolved.className!.split(" ").slice(1);

  // Assert
  expect(markers).toHaveLength(names.length);
  for (const marker of markers) {
    const property = marker.slice("layout-".length);
    expect(stylesheet).toContain(`.${marker} {`);
    expect(stylesheet).toContain(`--${marker}-md: var(--${marker});`);
    expect(stylesheet).toContain(`--${marker}-lg: var(--${marker}-md);`);
    expect(stylesheet).toContain(`${property}: var(--${marker});`);
    expect(stylesheet).toContain(`${property}: var(--${marker}-md);`);
    expect(stylesheet).toContain(`${property}: var(--${marker}-lg);`);
  }
});

test("emits one marker per property with only supplied slots and property-appropriate numeric units", () => {
  // Arrange
  const props = {
    direction: "column",
    "direction:md": "row",
    "direction:lg": undefined,
    gap: 0,
    "gap:lg": "calc(1rem + 4px)",
    flexGrow: 1,
    opacity: 0,
    col: 2,
    width: "var(--available-width)",
    pad: "8px 1rem",
    className: "custom",
  };

  // Act
  const resolved = resolveLayoutProps(props, "flex", flexProperties);
  const grid = resolveLayoutProps({ cols: 120 }, "grid", gridProperties);

  // Assert
  expect(grid.style["--layout-grid-template-columns"]).toBe("120px");
  expect(resolved.className).toBe(
    "flex layout-flex-direction layout-gap layout-flex-grow layout-opacity layout-grid-column layout-width layout-padding custom",
  );
  expect(resolved.style).toEqual({
    "--layout-flex-direction": "column",
    "--layout-flex-direction-md": "row",
    "--layout-gap": "0px",
    "--layout-gap-lg": "calc(1rem + 4px)",
    "--layout-flex-grow": "1",
    "--layout-opacity": "0",
    "--layout-grid-column": "2",
    "--layout-width": "var(--available-width)",
    "--layout-padding": "8px 1rem",
  } as LayoutStyle);
  expect(resolved).not.toHaveProperty("direction");
  expect(resolved).not.toHaveProperty("gap:lg");
});

test("keeps native props and direct styles intact without mutating input", () => {
  // Arrange
  const ref = { current: null };
  const onKeyDown = () => {};
  const props = {
    id: "layout",
    "data-state": "ready",
    role: "group",
    tabIndex: 0,
    ref,
    onKeyDown,
    children: "content",
    gap: 8,
    style: { gap: 2, color: "inherit", "--accent": "blue" },
  };

  // Act
  const resolved = resolveLayoutProps(props, "flex");

  // Assert
  expect(resolved).toMatchObject({
    id: props.id,
    role: props.role,
    tabIndex: props.tabIndex,
    children: props.children,
    "data-state": "ready",
  });
  expect(resolved.ref).toBe(ref);
  expect(resolved.onKeyDown).toBe(onKeyDown);
  expect(resolved.style).toEqual({ "--layout-gap": "8px", ...props.style });
  expect(props.style).toEqual({ gap: 2, color: "inherit", "--accent": "blue" });
});

// Arrange
test.each(
  [
    null,
    true,
    NaN,
    Infinity,
    {},
    [],
    "",
    "inherit",
    "-moz-initial",
    " INITIAL ",
    "unset",
    "revert",
    "revert-layer",
  ].map((value) => ({ value })),
)("rejects unsupported convenience values: %p", (testCase) => {
  // Act & Assert
  expect(() => resolveLayoutProps({ gap: testCase.value }, "flex")).toThrow(
    "Invalid layout value",
  );
});

// Arrange
test.each(["gap:base", "gap:xl", "gap:md:lg"])(
  "rejects unsupported responsive keys: %s",
  (name) => {
    // Act & Assert
    expect(() => resolveLayoutProps({ [name]: 4 }, "flex")).toThrow(
      "Unsupported layout breakpoint",
    );
  },
);
