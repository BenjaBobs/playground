import { expect, test } from "bun:test";
import type { ReactNode } from "react";
import { createRouter, resolveRoute } from "./createRouter";
import { LinkUrl } from "./LinkUrl";

test("a static subtree owns typed links used by its own index renderers", () => {
  // Arrange
  const feature = createRouter(
    {
      _index: (): ReactNode => feature.page._createLink(),
      page: () => "page",
      exercises: {
        _index: (): ReactNode => feature.exercises.typer._createLink(),
        typer: () => "typer",
      },
    },
    "/apps/feature",
  );
  const routes = createRouter({ apps: { feature } });

  // Act
  const index = resolveRoute(routes, "/apps/feature");
  const exercises = resolveRoute(routes, "/apps/feature/exercises");

  // Assert
  expect(index.element).toBe("/apps/feature/page");
  expect(exercises.element).toBe("/apps/feature/exercises/typer");
  expect(routes.apps.feature.page._createLink()).toBe(
    feature.page._createLink(),
  );
  expect(resolveRoute(routes, "/apps/feature/page").element).toBe("page");
});

test("composition snapshots source declarations and rebuilds independent group trees", () => {
  // Arrange
  const child = { _render: () => "first" };
  const definition = {
    _groups: [
      {
        _layout: (outlet: ReactNode) => `Group(${outlet})`,
        _index: () => "index",
        first: child,
        second: () => "second",
      },
    ] as const,
  };
  const feature = createRouter(definition, "/feature");
  child._render = () => "changed";

  // Act
  const first = createRouter({ feature });
  const second = createRouter({ feature });

  // Assert
  expect(resolveRoute(first, "/feature").element).toBe("Group(index)");
  expect(resolveRoute(first, "/feature/first").element).toBe("Group(first)");
  expect(resolveRoute(second, "/feature/second").element).toBe("Group(second)");
  expect(first.feature).not.toBe(feature);
  expect(first.feature.first).not.toBe(feature.first);
  expect(first.feature.first).not.toBe(second.feature.first);
  expect(first.feature._groups[0]).not.toBe(feature._groups[0]);
  expect(Reflect.get(first.feature._groups[0], "first")).toBe(
    first.feature.first,
  );
  expect(Reflect.get(first.feature.first, "_parent")).toBe(first.feature);
  expect(Reflect.get(feature.first, "_parent")).toBe(feature);
  expect(Reflect.get(feature, "_parent")).toBeUndefined();
  expect(LinkUrl.unwrap(feature.first._createLink())).toBe("/feature/first");
});

test("composed subtrees preserve ancestor parameters, binding, and group layouts", () => {
  // Arrange
  const feature = createRouter(
    {
      _groups: [
        {
          _layout: (outlet, params) => `${params.country}(${outlet})`,
          item: {
            ":slug": (params: { country: string; slug: string }) => params.slug,
          },
          other: () => "other",
        },
      ],
    },
    "/:country/feature",
  );
  const routes = createRouter({ ":country": { feature } });

  // Act
  const result = resolveRoute(routes, "/dk/feature/item/book");
  const link = routes[":country"]
    ._bind({ country: "dk" })
    .feature.item[":slug"]._createLink({ slug: "book" });

  // Assert
  expect(result.element).toBe("dk(book)");
  expect(LinkUrl.unwrap(link)).toBe("/dk/feature/item/book");
  expect(result.activeRoutes.map((route) => route.template)).toEqual([
    "",
    "/:country",
    "/:country/feature",
    "/:country/feature/item",
    "/:country/feature/item/:slug",
  ]);
});

test("composition rejects a mismatched mount even without type checking", () => {
  // Arrange
  const feature = createRouter({ page: () => "page" }, "/feature");

  // Act & Assert
  // @ts-expect-error the declared mount path is /feature, not /other
  expect(() => createRouter({ other: feature })).toThrow(/cannot mount/);
});

test("composition rejects bound views rather than silently losing bound parameters", () => {
  // Arrange
  const feature = createRouter({ page: () => "page" }, "/:country/feature");
  const bound = feature._bind({ country: "dk" });

  // Act & Assert
  // @ts-expect-error bound views are not reusable declarations
  expect(() => createRouter({ ":country": { feature: bound } })).toThrow(
    /bound view/,
  );
});

test("a statically composed subtree can also be mounted within a pathless group", () => {
  // Arrange
  const feature = createRouter({ page: () => "page" }, "/feature");
  const routes = createRouter({
    _groups: [
      {
        _layout: (outlet) => `RootGroup(${outlet})`,
        feature,
        other: () => "other",
      },
    ],
  });

  // Act
  const result = resolveRoute(routes, "/feature/page");

  // Assert
  expect(result.element).toBe("RootGroup(page)");
  expect(routes.feature.page._createLink()).toBe(feature.page._createLink());
});

// Bun checks this body without executing it.
function checkCompositionTypes() {
  const feature = createRouter(
    {
      item: {
        ":slug": (params: { country: string; slug: string }) =>
          params.country + params.slug,
      },
    },
    "/:country/feature",
  );
  const routes = createRouter({ ":country": { feature } });
  routes[":country"].feature.item[":slug"]._createLink({
    country: "dk",
    slug: "book",
  });
  routes[":country"]
    ._bind({ country: "dk" })
    .feature.item[":slug"]._createLink({
      slug: "book",
    });

  // @ts-expect-error composing does not lose the required ancestor parameter
  routes[":country"].feature.item[":slug"]._createLink({ slug: "book" });
  // @ts-expect-error composing does not lose the required descendant parameter
  feature.item[":slug"]._createLink({ country: "dk" });
  // @ts-expect-error an independent root cannot silently acquire another mount path
  createRouter({ feature: createRouter({ page: () => null }) });
  // @ts-expect-error a bound view cannot be used as an unbound declaration
  createRouter({ ":country": { feature: feature._bind({ country: "dk" }) } });
  // @ts-expect-error mount paths must be absolute
  createRouter({ page: () => null }, "feature");
}
void checkCompositionTypes;
