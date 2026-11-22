import { describe, expect, test } from "bun:test";
import { createRouter } from "./createRouter";
import { resolveElement } from "./createRouter.testing";

describe("_notFound (nested 404)", () => {
  test("renders the nearest ancestor _notFound inside its layout, keeping the chrome", () => {
    // Arrange
    const routes = createRouter({
      _layout: (outlet) => `Shell(${outlet})`,
      ":country": {
        _layout: (outlet, params: { country: string }) =>
          `Region:${params.country}(${outlet})`,
        _notFound: (params: { country: string }) => `404:${params.country}`,
        item: { _render: () => "Item" },
      },
    });

    // '/dk/item' matches; '/dk/nope' has no matching child under ':country' → its _notFound, wrapped
    // in the region layout (which is itself wrapped in the shell).
    // Act & Assert
    expect(resolveElement(routes, "/dk/item")).toBe("Shell(Region:dk(Item))");
    expect(resolveElement(routes, "/dk/nope")).toBe("Shell(Region:dk(404:dk))");
  });

  test("bubbles a deeper no-match up to the nearest ancestor _notFound", () => {
    // Arrange
    const routes = createRouter({
      _layout: (outlet) => `Shell(${outlet})`,
      _notFound: () => "ROOT-404",
      app: {
        _layout: (outlet) => `App(${outlet})`,
        dash: () => "Dash", // a leaf can't declare _notFound; app declares none either
      },
    });

    // '/app/dash/nope' fails below `dash`; neither dash nor app has `_notFound`, so root's fires —
    // wrapped in root's layout (the "nearest ancestor" semantics the title of the first test claims).
    // Act & Assert
    expect(resolveElement(routes, "/app/dash/nope")).toBe("Shell(ROOT-404)");
    expect(resolveElement(routes, "/app/dash")).toBe("Shell(App(Dash))");
  });

  test("falls through to a total no-match (null) when no ancestor declares _notFound", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      shop: {
        _layout: (outlet) => `Shop(${outlet})`,
        item: { _render: () => "Item" },
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/shop/nope")).toBeNull();
  });
});
