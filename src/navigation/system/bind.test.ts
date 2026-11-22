import { describe, expect, test } from "bun:test";
import { createRouter } from "./createRouter";
import { LinkUrl } from "./LinkUrl";

const routes = createRouter({
  _render: () => "home",
  ":country": {
    _layout: (outlet) => `[${outlet}]`,
    item: {
      _render: () => "items",
      ":slug": {
        _render: (params: { country: string; slug: string }) =>
          `${params.country}/${params.slug}`,
      },
    },
    return: {
      _render: (params: { country: string }) => `return ${params.country}`,
    },
  },
});

describe("_bind (curried params)", () => {
  test("binds an ancestor param so descendants only supply what is left", () => {
    // Arrange: the shared route fixture is defined above.

    // Act
    const dk = routes[":country"]._bind({ country: "dk" });

    // Assert
    expect(
      LinkUrl.unwrap(dk.item[":slug"]._createLink({ slug: "petrus" })),
    ).toBe("/dk/item/petrus");
    expect(LinkUrl.unwrap(dk.return._createLink())).toBe("/dk/return");
    expect(LinkUrl.unwrap(dk._createLink())).toBe("/dk");
  });

  test("an explicit per-call arg overrides a bound param", () => {
    // Arrange: the shared route fixture is defined above.

    // Act
    const dk = routes[":country"]._bind({ country: "dk" });

    // Assert
    expect(
      LinkUrl.unwrap(
        dk.item[":slug"]._createLink({ country: "se", slug: "x" }),
      ),
    ).toBe("/se/item/x");
  });

  test("binding is independent per call — one bound view does not leak into another", () => {
    // Arrange: the shared route fixture is defined above.

    // Act
    const dk = routes[":country"]._bind({ country: "dk" });
    const se = routes[":country"]._bind({ country: "se" });

    // Assert
    expect(LinkUrl.unwrap(dk.return._createLink())).toBe("/dk/return");
    expect(LinkUrl.unwrap(se.return._createLink())).toBe("/se/return");
  });

  test("type-safety (compile-time, validated by tsc)", () => {
    // Arrange
    // Type-only assertions: tsc checks this body, but it is never executed — the negative cases would
    // throw at runtime now that createLink is fail-fast on missing params.
    function assertTypes() {
      const dk = routes[":country"]._bind({ country: "dk" });

      // @ts-expect-error slug is still required after binding only country
      dk.item[":slug"]._createLink({});

      // @ts-expect-error 'nope' is not a param of the ':country' node
      routes[":country"]._bind({ nope: "x" });
    }

    // Act
    const assertionType = typeof assertTypes;

    // Assert
    expect(assertionType).toBe("function");
  });
});
