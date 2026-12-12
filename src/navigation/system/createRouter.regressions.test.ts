import { describe, expect, spyOn, test } from "bun:test";
import type { ReactNode } from "react";
import { createRouter, resolveRoute } from "./createRouter";
import { LinkUrl } from "./LinkUrl";

describe("runtime ownership", () => {
  test("constructs independent trees from frozen definitions reused under different parents", () => {
    // Arrange
    const sharedChild = Object.freeze({ _render: () => "shared" });
    const metadata = Object.freeze({ title: "Shared" });
    const definition = Object.freeze({
      first: Object.freeze({ _meta: metadata, child: sharedChild }),
      second: Object.freeze({ child: sharedChild }),
    });

    // Act
    const firstRouter = createRouter(definition);
    const secondRouter = createRouter(definition);
    const firstParent = Reflect.get(firstRouter.first.child, "_parent");

    // Assert
    expect(firstRouter).not.toBe(definition);
    expect(firstRouter.first.child).not.toBe(sharedChild);
    expect(firstRouter.first.child).not.toBe(firstRouter.second.child);
    expect(firstRouter.first.child).not.toBe(secondRouter.first.child);
    expect(firstRouter.first._meta).toBe(metadata);
    expect(firstParent).toBe(firstRouter.first);
    expect(LinkUrl.unwrap(firstRouter.first.child._createLink())).toBe(
      "/first/child",
    );
    expect(LinkUrl.unwrap(firstRouter.second.child._createLink())).toBe(
      "/second/child",
    );
    expect(Object.keys(sharedChild)).toEqual(["_render"]);
  });

  test("copies frozen group descriptors and children without hoisting into the input", () => {
    // Arrange
    const sharedChild = Object.freeze({ _render: () => "child" });
    const group = Object.freeze({
      _layout: (outlet: ReactNode) => `Group(${outlet})`,
      first: sharedChild,
      second: () => "second",
    });
    const definition = Object.freeze({
      _groups: Object.freeze([group] as const),
    });

    // Act
    const firstRouter = createRouter(definition);
    const secondRouter = createRouter(definition);

    // Assert
    expect(Object.keys(definition)).toEqual(["_groups"]);
    expect(firstRouter._groups).not.toBe(definition._groups);
    expect(firstRouter._groups[0]).not.toBe(group);
    expect(firstRouter.first).not.toBe(sharedChild);
    expect(firstRouter.first).not.toBe(secondRouter.first);
    expect(Reflect.get(firstRouter._groups[0], "first")).toBe(
      firstRouter.first,
    );
    expect(resolveRoute(firstRouter, "/first").element).toBe("Group(child)");
  });

  test("copies bound inputs and exposes frozen snapshots through chained views", () => {
    // Arrange
    const routes = createRouter({
      ":country": { item: { ":slug": () => null } },
    });
    const params = { country: "dk" };

    // Act
    const bound = routes[":country"]._bind(params);
    const rebound = bound._bind({ country: "se" });
    params.country = "changed";
    const snapshot = Reflect.get(bound, "_params");

    // Assert
    expect(
      LinkUrl.unwrap(bound.item[":slug"]._createLink({ slug: "book" })),
    ).toBe("/dk/item/book");
    expect(
      LinkUrl.unwrap(rebound.item[":slug"]._createLink({ slug: "book" })),
    ).toBe("/se/item/book");
    expect(snapshot).toEqual({ country: "dk" });
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Reflect.get(bound.item, "_params")).toEqual({ country: "dk" });
  });
});

describe("group matching", () => {
  test("flattens addressable children and applies group index and ancestor layouts", () => {
    // Arrange
    const routes = createRouter({
      _layout: (outlet) => `Root(${outlet})`,
      ":country": {
        _layout: (outlet, params) => `Region:${params.country}(${outlet})`,
        _groups: [
          {
            _layout: (outlet, params) => `Group:${params.country}(${outlet})`,
            _index: (params) => `Index:${params.country}`,
            item: {
              ":slug": (params: { country: string; slug: string }) =>
                params.slug,
            },
            return: () => "return",
          },
        ],
      },
    });

    // Act
    const index = resolveRoute(routes, "/dk");
    const item = resolveRoute(routes, "/dk/item/book");
    const link = routes[":country"]
      ._bind({ country: "dk" })
      .item[":slug"]._createLink({ slug: "book" });

    // Assert
    expect(index.element).toBe("Root(Region:dk(Group:dk(Index:dk)))");
    expect(item.element).toBe("Root(Region:dk(Group:dk(book)))");
    expect(item.activeRoutes.map((route) => route.template)).toEqual([
      "",
      "/:country",
      "/:country/item",
      "/:country/item/:slug",
    ]);
    expect(LinkUrl.unwrap(link)).toBe("/dk/item/book");
  });

  test("prefers a direct index over a group index", () => {
    // Arrange
    const routes = createRouter({
      _index: () => "direct",
      _groups: [
        {
          _layout: (outlet) => `Group(${outlet})`,
          _index: () => "group",
          first: () => null,
          second: () => null,
        },
      ],
    });

    // Act
    const resolution = resolveRoute(routes, "/");

    // Assert
    expect(resolution.element).toBe("direct");
  });

  test("rejects group children colliding with direct children or earlier groups", () => {
    // Arrange
    const group = {
      _layout: (outlet: ReactNode) => outlet,
      first: () => null,
      second: () => null,
    };

    // Act & Assert
    expect(() => createRouter({ first: () => null, _groups: [group] })).toThrow(
      /duplicate route/,
    );
    expect(() => createRouter({ _groups: [group, group] })).toThrow(
      /duplicate route/,
    );
  });

  test("rejects multiple group indexes", () => {
    // Arrange
    const first = {
      _layout: (outlet: ReactNode) => outlet,
      _index: () => null,
      a: () => null,
      b: () => null,
    };
    const second = {
      _layout: (outlet: ReactNode) => outlet,
      _index: () => null,
      c: () => null,
      d: () => null,
    };

    // Act & Assert
    expect(() => createRouter({ _groups: [first, second] })).toThrow(
      /multiple _groups/,
    );
  });

  test("warns for redundant groups and keeps first-param semantics without backtracking", () => {
    // Arrange
    const warning = spyOn(console, "warn").mockImplementation(() => {});
    try {
      // Act
      const routes = createRouter({
        _groups: [
          { _layout: (outlet) => outlet, ":first": { known: () => "first" } },
        ],
        ":second": { other: () => "second" },
      });
      const resolution = resolveRoute(routes, "/value/known");

      // Assert
      expect(
        warning.mock.calls.some((call) => /redundant/.test(String(call[0]))),
      ).toBe(true);
      expect(
        warning.mock.calls.some((call) =>
          /multiple param children/.test(String(call[0])),
        ),
      ).toBe(true);
      expect(resolution.matched).toBe(false);
    } finally {
      warning.mockRestore();
    }
  });
});

describe("matching failure boundaries", () => {
  test("prunes failed descendants and group layouts to the handling ancestor's param scope", () => {
    // Arrange
    const routes = createRouter({
      _layout: (outlet) => `Root(${outlet})`,
      ":country": {
        _layout: (outlet, params) => `Region:${params.country}(${outlet})`,
        _notFound: (params) => `404:${Object.keys(params).join(",")}`,
        _groups: [
          {
            _layout: (outlet) => `DiscardedGroup(${outlet})`,
            item: {
              _layout: (outlet: ReactNode) => `DiscardedItem(${outlet})`,
              ":slug": () => null,
            },
            other: () => null,
          },
        ],
      },
    });

    // Act
    const resolution = resolveRoute(routes, "/dk/item/book/missing");

    // Assert
    expect(resolution.matched).toBe(true);
    expect(resolution.element).toBe("Root(Region:dk(404:country))");
    expect(resolution.activeRoutes).toEqual([
      { template: "", params: {}, meta: undefined },
      { template: "/:country", params: { country: "dk" }, meta: undefined },
    ]);
  });

  test("retains a group wrapper above a descendant that handles its own 404", () => {
    // Arrange
    const routes = createRouter({
      _groups: [
        {
          _layout: (outlet) => `Group(${outlet})`,
          item: {
            _layout: (outlet: ReactNode) => `Item(${outlet})`,
            _notFound: () => "404",
            ":slug": () => null,
          },
          other: () => null,
        },
      ],
    });

    // Act
    const resolution = resolveRoute(routes, "/item/book/missing");

    // Assert
    expect(resolution.element).toBe("Group(Item(404))");
    expect(resolution.activeRoutes.map((route) => route.template)).toEqual([
      "",
      "/item",
    ]);
  });

  // Arrange
  test.each(["/missing", "/shop/missing", "/shop/item/book/missing"])(
    "clears the element and active chain on an unhandled miss at %s",
    (path) => {
      // Arrange
      const routes = createRouter({
        _render: () => "home",
        shop: {
          _layout: (outlet) => `Shop(${outlet})`,
          item: { ":slug": () => null },
        },
      });

      // Act
      const resolution = resolveRoute(routes, path);

      // Assert
      expect(resolution).toEqual({
        element: null,
        activeRoutes: [],
        matched: false,
      });
    },
  );

  test("distinguishes a null 404 and a null leaf from total no-match", () => {
    // Arrange
    const routes = createRouter({ _notFound: () => null, item: () => null });

    // Act
    const leaf = resolveRoute(routes, "/item");
    const notFound = resolveRoute(routes, "/item/missing");

    // Assert
    expect(leaf.matched).toBe(true);
    expect(leaf.element).toBeNull();
    expect(notFound.matched).toBe(true);
    expect(notFound.element).toBeNull();
    expect(notFound.activeRoutes.map((route) => route.template)).toEqual([""]);
  });

  test("treats malformed parameter decoding as a local match failure", () => {
    // Arrange
    const routes = createRouter({
      _notFound: () => "root404",
      ":country": {
        _notFound: (params) => `region404:${params.country}`,
        item: { ":slug": () => "item" },
      },
    });

    // Act
    const local = resolveRoute(routes, "/dk/item/%E0%A4%A");
    const root = resolveRoute(routes, "/%ZZ/item/book");
    const unhandled = resolveRoute(createRouter({ ":id": () => null }), "/%ZZ");

    // Assert
    expect(local.element).toBe("region404:dk");
    expect(local.activeRoutes.map((route) => route.template)).toEqual([
      "",
      "/:country",
    ]);
    expect(root.element).toBe("root404");
    expect(root.activeRoutes.map((route) => route.template)).toEqual([""]);
    expect(unhandled).toEqual({
      element: null,
      activeRoutes: [],
      matched: false,
    });
  });

  test("does not catch renderer, layout or not-found exceptions", () => {
    // Arrange
    const failure = new URIError("application failure");
    const throwFailure = (): never => {
      throw failure;
    };
    const renderRoutes = createRouter({
      ":id": throwFailure,
      _notFound: () => "404",
    });
    const layoutRoutes = createRouter({
      _layout: throwFailure,
      ":id": () => null,
    });
    const notFoundRoutes = createRouter({
      _notFound: throwFailure,
      ":id": { child: () => null },
    });

    // Act & Assert
    expect(() => resolveRoute(renderRoutes, "/id")).toThrow(failure);
    expect(() => resolveRoute(layoutRoutes, "/id")).toThrow(failure);
    expect(() => resolveRoute(notFoundRoutes, "/%ZZ")).toThrow(failure);
  });

  test("prefers static segments and decodes parameters exactly once after splitting", () => {
    // Arrange
    const routes = createRouter({
      ":id": (params) => params.id,
      fixed: () => "static",
    });
    const parameter = "a/b $& $1 #? %2F";

    // Act
    const staticMatch = resolveRoute(routes, "/fixed");
    const roundTrip = resolveRoute(
      routes,
      routes[":id"]._createLink({ id: parameter }),
    );

    // Assert
    expect(staticMatch.element).toBe("static");
    expect(roundTrip.element).toBe(parameter);
    expect(Object.isFrozen(roundTrip.activeRoutes[1].params)).toBe(true);
    expect(resolveRoute(routes, "/%252F").element).toBe("%2F");
    expect(
      resolveRoute(createRouter({ known: () => null }), "/toString").matched,
    ).toBe(false);
    expect(LinkUrl.unwrap(routes[":id"]._createLink({ id: "$&" }))).toBe(
      "/%24%26",
    );
  });
});
