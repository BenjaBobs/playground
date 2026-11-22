import {
  type ActiveRoute,
  type ParamNames,
  type PathParamsObject,
  type Router,
  resolveRoute,
} from "./createRouter";
import { createContext, type ReactNode, useContext, useMemo } from "react";

// The active-route chain (ancestor→leaf), provided once around the resolved tree by RouterProvider.
const EMPTY_ACTIVE_ROUTES: readonly ActiveRoute[] = [];
const EMPTY_PARAMS: Readonly<Record<string, string>> = Object.freeze({});
const ActiveRoutesContext = createContext<readonly ActiveRoute[] | null>(null);

/**
 * Resolve `path` against `router` and render the result under the active-route context, so the
 * route-aware hooks (useActiveRoute / useActiveRoutes / useActiveRouteParams / useRouteSubtree) work
 * anywhere below. Renders `fallback` when nothing matches. Memoised by (router, path) so the chain is
 * stable across non-navigation re-renders.
 */
export function RouterProvider<
  TPath extends string,
  TInput extends object,
  TBound extends string,
>(props: {
  router: Router<TPath, TInput, TBound>;
  path: string;
  fallback?: ReactNode;
}): ReactNode {
  const { element, activeRoutes, matched } = useMemo(
    () => resolveRoute(props.router, props.path),
    [props.router, props.path],
  );

  return (
    <ActiveRoutesContext.Provider value={activeRoutes}>
      {matched ? element : (props.fallback ?? null)}
    </ActiveRoutesContext.Provider>
  );
}

/** The active-route chain, ancestor→leaf — for breadcrumbs or per-route `_meta`. Empty outside a RouterProvider. */
export function useActiveRoutes(): readonly ActiveRoute[] {
  return useContext(ActiveRoutesContext) ?? EMPTY_ACTIVE_ROUTES;
}

/** The active (leaf) route, or null when rendered outside a RouterProvider / nothing matched. */
export function useActiveRoute(): ActiveRoute | null {
  const activeRoutes = useActiveRoutes();

  return activeRoutes[activeRoutes.length - 1] ?? null;
}

/**
 * The active route's accumulated path params. Loosely typed by design (the chain is one value shared
 * by the whole tree); recover precise, node-scoped types via useRouteSubtree.
 */
export function useActiveRouteParams(): Readonly<Record<string, string>> {
  return useActiveRoute()?.params ?? EMPTY_PARAMS;
}

/**
 * A router subtree with `node`'s own path params bound, plus a typed `_params` snapshot of them.
 * The binding is sound because you name the node (its params are statically known) and it is checked
 * against the active route at runtime.
 */
export type BoundSubtree<
  TPath extends string,
  TInput extends object,
  TBound extends string,
> = Router<TPath, TInput, TBound | ParamNames<TPath>> & {
  readonly _params: Readonly<PathParamsObject<TPath>>;
};

/**
 * Bind `node` to the active route's params, or throw if the active route is not under `node` (or a
 * required param is absent). Naming the node is what makes this type-safe where an ambient "current
 * params" hook can't be; the throw keeps it honest — a wrong-route call fails loud in tests instead
 * of silently producing a broken link.
 */
export function useRouteSubtree<
  TPath extends string,
  TInput extends object,
  TBound extends string,
>(node: Router<TPath, TInput, TBound>): BoundSubtree<TPath, TInput, TBound> {
  const active = useActiveRoute();
  const bound = getBoundParamsForNode(node._fullPath, active, true) ?? {};
  const key = createBoundKey(bound);

  // The key tracks bound values rather than the freshly allocated record's identity.
  return useMemo(
    // Runtime validation above guarantees `bound` holds exactly this node's params, which is what
    // BoundSubtree asserts; bindView exposes the matching `_params` at runtime.
    () =>
      node._bind(bound as PathParamsObject<TPath>) as BoundSubtree<
        TPath,
        TInput,
        TBound
      >,
    [node, key],
  );
}

/** Like useRouteSubtree, but returns null instead of throwing when the active route is not under `node`. */
export function useRouteSubtreeMaybe<
  TPath extends string,
  TInput extends object,
  TBound extends string,
>(
  node: Router<TPath, TInput, TBound>,
): BoundSubtree<TPath, TInput, TBound> | null {
  const active = useActiveRoute();
  const bound = getBoundParamsForNode(node._fullPath, active, false);
  // Distinguish "under, no params" (bound = {}) from "not under" (bound = null) — both would otherwise
  // key to '' and never recompute the memo when a persistent component toggles between them.
  const key = bound ? `under:${createBoundKey(bound)}` : "absent";

  return useMemo(
    () =>
      bound
        ? (node._bind(bound as PathParamsObject<TPath>) as BoundSubtree<
            TPath,
            TInput,
            TBound
          >)
        : null,
    [node, key],
  );
}

// Extract the params `nodeFullPath` needs from the active route, validating the active route is
// actually under this node. Returns null on any mismatch; when `shouldThrow` is set, throws instead.
function getBoundParamsForNode(
  nodeFullPath: string,
  active: ActiveRoute | null,
  shouldThrow: boolean,
): Record<string, string> | null {
  const fail = (reason: string): null => {
    if (shouldThrow)
      throw new Error(`useRouteSubtree("${nodeFullPath}"): ${reason}`);

    return null;
  };

  if (!active)
    return fail("no active route — is this rendered under a RouterProvider?");

  if (!isUnderTemplate(active.template, nodeFullPath))
    return fail(`active route "${active.template}" is not under this subtree`);

  const bound: Record<string, string> = {};
  for (const segment of nodeFullPath.split("/")) {
    if (!segment.startsWith(":")) continue;

    const name = segment.slice(1);
    const value = active.params[name];
    if (value === undefined)
      return fail(
        `required param ":${name}" is not present in the active route`,
      );

    bound[name] = value;
  }

  return bound;
}

function isUnderTemplate(
  activeTemplate: string,
  nodeFullPath: string,
): boolean {
  return (
    activeTemplate === nodeFullPath ||
    activeTemplate.startsWith(`${nodeFullPath}/`)
  );
}

function createBoundKey(bound: Record<string, string>): string {
  // URLSearchParams encodes values, so a `&`/`=` inside a value can't collide two distinct param sets.
  return new URLSearchParams(Object.entries(bound).sort()).toString();
}
