import { describe, expect, test } from "bun:test";
import type { BoundSubtree } from "./active-route";
import {
  createRouter,
  type ParamNames,
  type PathParamsObject,
} from "./createRouter";

// Strict type equality (invariant): true only when A and B are the exact same type.
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Expect<T extends true> = T;

// These aliases fail to compile if the exposed types ever drift — that is the whole test. They pin the
// public contract of createRouter's exposed helper types.

// Path-param extraction is exact (not widened, not optional).
export type ParamsTwo = Expect<
  Equal<
    PathParamsObject<"/:country/item/:slug">,
    { country: string; slug: string }
  >
>;
export type ParamsNone = Expect<
  // A parameter-free path yields exactly `{}`.
  Equal<PathParamsObject<"/shop/item">, {}>
>;
export type Names = Expect<
  Equal<ParamNames<"/:country/item/:slug">, "country" | "slug">
>;

const routes = createRouter({
  _render: () => null,
  ":country": {
    _layout: (outlet) => outlet,
    item: { ":slug": { _render: () => null } },
    return: { _render: () => null },
  },
});

// Compile-time assertions kept out of runtime; tsc checks the body.
function typeAssertions() {
  // _createLink on a two-param leaf requires exactly those params (unbound).
  type LinkArg = Parameters<
    (typeof routes)[":country"]["item"][":slug"]["_createLink"]
  >[0];
  const ok: LinkArg = { country: "dk", slug: "x" };
  void ok;
  // @ts-expect-error slug is required
  const missing: LinkArg = { country: "dk" };
  void missing;

  // _bind narrows the link contract: after binding country, slug alone suffices.
  const dk = routes[":country"]._bind({ country: "dk" });
  dk.item[":slug"]._createLink({ slug: "x" });

  // useRouteSubtree's return exposes a fully-typed _params for the node.
  type Params = BoundSubtree<"/:country", object, never>["_params"];
  const paramsPinned: Expect<Equal<Params, Readonly<{ country: string }>>> =
    true;
  void paramsPinned;

  const readonlyParams = { country: "dk" } as const;
  routes[":country"]._bind(readonlyParams).return._createLink();

  // @ts-expect-error runtime routing state is readonly
  routes._fullPath = "/changed";

  const snapshot = {} as Params;
  // @ts-expect-error subtree params are readonly snapshots
  snapshot.country = "changed";

  // @ts-expect-error a reserved key cannot be a child route
  createRouter({ _render: () => null, _nope: { _render: () => null } });
}
void typeAssertions;

describe("router exposed types", () => {
  test("type-level contract compiles (assertions validated by tsc)", () => {
    // Arrange
    const createCountryLink = routes[":country"]._createLink;

    // Act
    const linkBuilderType = typeof createCountryLink;

    // Assert
    expect(linkBuilderType).toBe("function");
  });
});
