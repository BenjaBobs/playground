import { describe, expect, test } from "bun:test";
import { createRouter } from "./createRouter";
import { resolveElement } from "./createRouter.testing";

describe("_index (index route)", () => {
  test("renders _index into the wrapper outlet at the layout path, children below it", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      shop: {
        _layout: (outlet) => `Shop[${outlet}]`,
        _index: () => "Overview",
        item: { _render: () => "Item" },
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/shop")).toBe("Shop[Overview]");
    expect(resolveElement(routes, "/shop/item")).toBe("Shop[Item]");
  });

  test("_index receives the accumulated params", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      ":country": {
        _layout: (outlet) => `[${outlet}]`,
        _index: (params: { country: string }) => `Overview ${params.country}`,
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/dk")).toBe("[Overview dk]");
  });

  test("a wrapper without _index still renders an empty outlet at its path", () => {
    // Arrange
    const routes = createRouter({
      _render: () => "home",
      shop: {
        _layout: (outlet) => (outlet ? `Shop[${outlet}]` : "Shop[]"),
        item: { _render: () => "Item" },
      },
    });

    // Act & Assert
    expect(resolveElement(routes, "/shop")).toBe("Shop[]");
  });
});
