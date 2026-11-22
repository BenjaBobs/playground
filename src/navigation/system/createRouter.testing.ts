import { type Router, resolveRoute } from "./createRouter";
import type { ReactNode } from "react";

/**
 * Test helper: resolve a path to just its rendered element, discarding the active-route chain.
 * Production code renders through `<RouterProvider>`; the pure-resolution tests use this instead.
 */
export function resolveElement<
  TPath extends string,
  TInput extends object,
  TBound extends string,
>(router: Router<TPath, TInput, TBound>, path: string): ReactNode {
  return resolveRoute(router, path).element;
}
