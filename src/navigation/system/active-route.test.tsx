import { describe, expect, test } from "bun:test";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { withTestClient } from "../../testing/runWithReactDom.testing";
import {
  RouterProvider,
  useActiveRoute,
  useActiveRouteParams,
  useActiveRoutes,
  useRouteSubtree,
  useRouteSubtreeMaybe,
} from "./active-route";
import { type ActiveRoute, createRouter } from "./createRouter";
import { LinkUrl } from "./LinkUrl";

describe("active-route hooks", () => {
  test(
    "exposes leaf params and ancestor metadata",
    withTestClient(async (client) => {
      // Arrange
      function Probe() {
        const params = useActiveRouteParams();
        const titles = useActiveRoutes()
          .map((route) => (route.meta as { title?: string } | undefined)?.title)
          .filter(Boolean);

        return (
          <span>{`${params.country}/${params.slug}:${titles.join(",")}`}</span>
        );
      }

      const routes = createRouter({
        _meta: { title: "Root" },
        ":country": {
          _layout: (outlet) => <div>{outlet}</div>,
          _meta: { title: "Region" },
          item: { ":slug": () => <Probe /> },
        },
      });

      // Act
      await client.render(
        <RouterProvider router={routes} path="/dk/item/petrus" />,
      );

      // Assert
      expect(client.getText()).toBe("dk/petrus:Root,Region");
    }),
  );

  test(
    "binds subtree links and exposes a readonly parameter snapshot",
    withTestClient(async (client) => {
      // Arrange
      function BackLink() {
        const shop = useRouteSubtree(routes[":country"]);

        return (
          <a href={LinkUrl.unwrap(shop.return._createLink())}>
            {shop._params.country}
          </a>
        );
      }

      const routes = createRouter({
        ":country": {
          _layout: (outlet) => <div>{outlet}</div>,
          item: { ":slug": () => <BackLink /> },
          return: () => <span>return</span>,
        },
      });

      // Act
      const markup = renderToStaticMarkup(
        <RouterProvider router={routes} path="/dk/item/petrus" />,
      );

      // Assert
      expect(markup).toContain('href="/dk/return"');
      expect(markup).toContain(">dk</a>");

      // Act
      await client.render(
        <RouterProvider router={routes} path="/dk/item/petrus" />,
      );

      // Assert
      expect(client.getText()).toBe("dk");
    }),
  );

  test(
    "renders null for a matched null route and fallback only for a total no-match",
    withTestClient(async (client) => {
      // Arrange
      const routes = createRouter({
        _render: () => null,
        other: () => "other",
      });

      // Act
      await client.render(
        <RouterProvider router={routes} path="/" fallback="FALLBACK" />,
      );

      // Assert
      expect(client.getText()).toBe("");

      // Act
      await client.render(
        <RouterProvider router={routes} path="/missing" fallback="FALLBACK" />,
      );

      // Assert
      expect(client.getText()).toBe("FALLBACK");
    }),
  );

  test("throws for a subtree outside the active route", () => {
    // Arrange
    function Probe() {
      useRouteSubtree(routes.other[":id"]);

      return null;
    }

    const routes = createRouter({
      _render: () => <Probe />,
      other: { ":id": () => null },
    });

    // Act & Assert
    expect(() =>
      renderToStaticMarkup(<RouterProvider router={routes} path="/" />),
    ).toThrow(/not under/);
  });

  test("returns empty observations outside a provider and rejects required binding", () => {
    // Arrange
    const routes = createRouter({ other: () => null });
    function OptionalProbe() {
      expect(useActiveRoutes()).toEqual([]);
      expect(useActiveRoute()).toBeNull();
      expect(useActiveRouteParams()).toEqual({});
      expect(useRouteSubtreeMaybe(routes)).toBeNull();

      return null;
    }

    function RequiredProbe() {
      useRouteSubtree(routes);

      return null;
    }

    // Act & Assert
    expect(renderToStaticMarkup(<OptionalProbe />)).toBe("");
    expect(() => renderToStaticMarkup(<RequiredProbe />)).toThrow(
      /no active route/,
    );
  });

  test(
    "memoizes the active chain across unrelated provider rerenders",
    withTestClient(async (client) => {
      // Arrange
      const chains: (readonly ActiveRoute[])[] = [];
      let rerenderProbe = () => {};
      let resolutionCount = 0;
      function Probe() {
        const [, setRevision] = useState(0);
        rerenderProbe = () => setRevision((revision) => revision + 1);
        chains.push(useActiveRoutes());

        return null;
      }

      const routes = createRouter({
        _render: () => {
          resolutionCount++;

          return <Probe />;
        },
      });

      // Act
      await client.render(<RouterProvider router={routes} path="/" />);
      await client.render(<RouterProvider router={routes} path="/" />);
      await client.update(rerenderProbe);

      // Assert
      expect(resolutionCount).toBe(1);
      expect(chains.length).toBeGreaterThanOrEqual(2);
      expect(chains.every((chain) => chain === chains[0])).toBe(true);
    }),
  );

  test(
    "keeps optional subtree binding stable and updates on entry, exit and param changes",
    withTestClient(async (client) => {
      // Arrange
      const bindings: unknown[] = [];
      function Probe() {
        const shop = useRouteSubtreeMaybe(routes[":country"]);
        bindings.push(shop);

        return <span>{shop ? shop.return._createLink() : "absent"}</span>;
      }

      const routes = createRouter({
        _layout: (outlet) => (
          <>
            <Probe />
            {outlet}
          </>
        ),
        _index: () => null,
        ":country": {
          item: { ":slug": () => null },
          return: () => null,
        },
      });

      // Act
      await client.render(<RouterProvider router={routes} path="/" />);

      // Assert
      expect(client.getText()).toBe("absent");

      // Act
      await client.render(
        <RouterProvider router={routes} path="/dk/item/first" />,
      );
      const firstBinding = bindings[bindings.length - 1];
      await client.render(
        <RouterProvider router={routes} path="/dk/item/second" />,
      );

      // Assert
      expect(client.getText()).toBe("/dk/return");
      expect(bindings[bindings.length - 1]).toBe(firstBinding);

      // Act
      await client.render(
        <RouterProvider router={routes} path="/se/item/second" />,
      );

      // Assert
      expect(client.getText()).toBe("/se/return");
      expect(bindings[bindings.length - 1]).not.toBe(firstBinding);

      // Act
      await client.render(<RouterProvider router={routes} path="/" />);

      // Assert
      expect(client.getText()).toBe("absent");
      expect(bindings[bindings.length - 1]).toBeNull();
    }),
  );

  test(
    "distinguishes parameter-free subtree entry from absence on segment boundaries",
    withTestClient(async (client) => {
      // Arrange
      function Probe() {
        const shop = useRouteSubtreeMaybe(routes.shop);

        return <span>{shop ? shop._createLink() : "absent"}</span>;
      }

      const routes = createRouter({
        _layout: (outlet) => (
          <>
            <Probe />
            {outlet}
          </>
        ),
        shop: () => null,
        shopping: () => null,
      });

      // Act
      await client.render(<RouterProvider router={routes} path="/shopping" />);

      // Assert
      expect(client.getText()).toBe("absent");

      // Act
      await client.render(<RouterProvider router={routes} path="/shop" />);

      // Assert
      expect(client.getText()).toBe("/shop");

      // Act
      await client.render(<RouterProvider router={routes} path="/shopping" />);

      // Assert
      expect(client.getText()).toBe("absent");
    }),
  );

  test(
    "memoizes required binding by node-scoped params and replaces it when those params change",
    withTestClient(async (client) => {
      // Arrange
      const bindings: unknown[] = [];
      function Probe() {
        const shop = useRouteSubtree(routes[":country"]);
        bindings.push(shop);

        return <span>{shop.return._createLink()}</span>;
      }

      const routes = createRouter({
        ":country": {
          _layout: (outlet) => (
            <>
              <Probe />
              {outlet}
            </>
          ),
          item: { ":slug": () => null },
          return: () => null,
        },
      });

      // Act
      await client.render(
        <RouterProvider router={routes} path="/dk/item/first" />,
      );
      const firstBinding = bindings[bindings.length - 1];
      await client.render(
        <RouterProvider router={routes} path="/dk/item/second" />,
      );

      // Assert
      expect(client.getText()).toBe("/dk/return");
      expect(bindings[bindings.length - 1]).toBe(firstBinding);
      expect(Reflect.get(firstBinding as object, "_params")).toEqual({
        country: "dk",
      });
      expect(
        Object.isFrozen(Reflect.get(firstBinding as object, "_params")),
      ).toBe(true);

      // Act
      await client.render(
        <RouterProvider router={routes} path="/se/item/second" />,
      );

      // Assert
      expect(client.getText()).toBe("/se/return");
      expect(bindings[bindings.length - 1]).not.toBe(firstBinding);
      expect(Reflect.get(firstBinding as object, "_params")).toEqual({
        country: "dk",
      });
    }),
  );

  test(
    "recomputes resolution when the supplied router changes at the same path",
    withTestClient(async (client) => {
      // Arrange
      const firstRoutes = createRouter({ _render: () => "first" });
      const secondRoutes = createRouter({ _render: () => "second" });

      // Act
      await client.render(<RouterProvider router={firstRoutes} path="/" />);

      // Assert
      expect(client.getText()).toBe("first");

      // Act
      await client.render(<RouterProvider router={secondRoutes} path="/" />);

      // Assert
      expect(client.getText()).toBe("second");
    }),
  );

  test(
    "provides empty fallback context instead of leaking an outer active chain",
    withTestClient(async (client) => {
      // Arrange
      const innerRoutes = createRouter({ known: () => null });
      function FallbackProbe() {
        const activeRoutes = useActiveRoutes();
        const activeRoute = useActiveRoute();

        return <span>{`${activeRoutes.length}:${activeRoute === null}`}</span>;
      }

      const outerRoutes = createRouter({
        _render: () => (
          <RouterProvider
            router={innerRoutes}
            path="/missing"
            fallback={<FallbackProbe />}
          />
        ),
      });

      // Act
      await client.render(<RouterProvider router={outerRoutes} path="/" />);

      // Assert
      expect(client.getText()).toBe("0:true");
    }),
  );

  test(
    "exposes only the ancestor 404 chain to persistent layout hooks",
    withTestClient(async (client) => {
      // Arrange
      function Probe() {
        const active = useActiveRoute();
        const child = useRouteSubtreeMaybe(routes[":country"].item);

        return <span>{`${active?.template}:${child === null}`}</span>;
      }

      const routes = createRouter({
        _layout: (outlet) => (
          <>
            <Probe />
            {outlet}
          </>
        ),
        ":country": {
          _notFound: () => "404",
          item: { ":slug": () => null },
        },
      });

      // Act
      await client.render(
        <RouterProvider router={routes} path="/dk/item/book/unknown" />,
      );

      // Assert
      expect(client.getText()).toBe("/:country:true404");
    }),
  );
});
