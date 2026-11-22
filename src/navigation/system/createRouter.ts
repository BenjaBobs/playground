import type { ReactNode } from "react";
import { LinkUrl } from "./LinkUrl";

const reservedPropPrefix = "_" as const;
const NO_MATCH = Symbol("no-match");
const routerDefinition = Symbol("router-definition");

// Convert path parameters to object type
export type PathParamsObject<TPath extends string> = {
  [key in Exclude<PathParams<TPath>, undefined>]: string;
};

// Param names present in a path, as a string union (e.g. '/:country/item/:slug' -> 'country' | 'slug').
export type ParamNames<TPath extends string> = Extract<
  keyof PathParamsObject<TPath>,
  string
>;

// Route input combines descriptor and children
export type RouteInput<
  TPath extends string,
  TInput extends object,
> = RouteDescriptor<TPath> & RouteChildren<TPath, TInput>;

// Router type: input's reserved fields enhanced with runtime properties (prefixed with _).
// TBound tracks which path params have already been supplied via _bind(), so link builders at and
// below the bound node stop asking for them.
export type Router<
  TPath extends string,
  TInput extends object,
  TBound extends string = never,
> = Readonly<ReservedFields<TInput>> & {
  readonly [routerDefinition]: { path: TPath; input: TInput; bound: TBound };
  readonly _fullPath: string;
  readonly _createLink: LinkFn<TPath, TBound>;
  readonly _bind: <K extends ParamNames<TPath>>(partial: {
    readonly [P in K]: string;
  }) => Router<TPath, TInput, TBound | K>;
} & {
  // Direct + flattened group children, each recursively a Router at `${TPath}/${K}`, threading TBound.
  // A bare-function child is a leaf (its params still typed via _createLink); an object child recurses.
  readonly [
    K in keyof ChildInputs<TInput> as K extends `${ReservedPropPrefix}${string}`
      ? never
      : K
  ]: K extends string
    ? ChildInputs<TInput>[K] extends (...args: never[]) => unknown
      ? Router<`${TPath}/${K}`, LeafRoute, TBound>
      : ChildInputs<TInput>[K] extends {
            [routerDefinition]: { input: infer TChild extends object };
          }
        ? Router<`${TPath}/${K}`, TChild, TBound>
        : ChildInputs<TInput>[K] extends object
          ? Router<`${TPath}/${K}`, ChildInputs<TInput>[K], TBound>
          : ChildInputs<TInput>[K]
    : ChildInputs<TInput>[K];
};

// One route in the active chain, ancestor-first. `params` is loosely typed (a plain record) — the
// chain is one value shared by the whole tree regardless of route; precise param typing is recovered
// at the hook boundary (useRouteSubtree). `template` is the route's pattern, `meta` its `_meta`.
export type ActiveRoute = {
  readonly template: string;
  readonly params: Readonly<Record<string, string>>;
  readonly meta: unknown;
};

// Create a typesafe router from route input
export function createRouter<TInput extends RouteInput<"", TInput>>(
  routerInput: TInput,
): Router<"", TInput>;
export function createRouter<
  const TPath extends `/${string}`,
  TInput extends RouteInput<TPath, TInput>,
>(routerInput: TInput, mountPath: TPath): Router<TPath, TInput>;
export function createRouter(routerInput: object, mountPath = ""): unknown {
  // The builder walks a loosely-typed runtime node; `Router` is its precise, typed view of the result.
  return buildRouterOutput(
    mountPath,
    snapshotDefinition(routerInput as RuntimeNode),
  );
}

// Resolve a path to its rendered element and the active-route chain (ancestor→leaf) it produced.
export function resolveRoute<
  TPath extends string,
  TInput extends object,
  TBound extends string,
>(
  router: Router<TPath, TInput, TBound>,
  path: string,
): { element: ReactNode; activeRoutes: ActiveRoute[]; matched: boolean } {
  const segments = path.split("/").filter(Boolean);
  const activeRoutes: ActiveRoute[] = [];
  // `router` is the typed public view of the runtime node the resolver walks.
  const result = resolveRouteSegments(
    router as unknown as RuntimeNode,
    segments,
    {},
    activeRoutes,
  );

  const matched = result !== NO_MATCH;

  return {
    element: matched ? result : null,
    activeRoutes: matched ? activeRoutes : [],
    matched,
  };
}

// Extract path parameters from route path string
type PathParams<TPath extends string> =
  TPath extends `:${infer PathParam}/${infer Rest}`
    ? PathParam | PathParams<Rest>
    : TPath extends `:${infer PathParam}`
      ? PathParam
      : TPath extends `${string}/${infer Rest}`
        ? PathParams<Rest>
        : undefined;

// Define reserved property names that are added by the router (with _ prefix)
type ReservedPropPrefix = typeof reservedPropPrefix;

type Renderer<TPath extends string> = (
  args: PathParamsObject<TPath>,
) => ReactNode;

// A layout receives what it wraps (outlet) first — always used — and the route params second, which
// many layouts ignore. This ordering differs from the content fns (Renderer takes params first) on
// purpose: a layout's primary input is its outlet.
type Layout<TPath extends string> = (
  outlet: ReactNode,
  args: PathParamsObject<TPath>,
) => ReactNode;

// Contextual shape of a single _groups group: it must carry a wrapper (so its params get typed) and
// may carry an _index; the index signature lets it also hold arbitrary child-route keys (validated
// precisely in ValidateGroup, not here). Groups are declared as a non-empty *tuple* so each group's
// child types survive inference — an array type would collapse them to a union and break flattening.
type GroupShape<TPath extends string> = {
  _layout: Layout<TPath>;
  _index?: Renderer<TPath>;
  [childSegment: string]: unknown;
};

type RouteGroups<TPath extends string> = readonly [
  GroupShape<TPath>,
  ...GroupShape<TPath>[],
];

// Route descriptor defines either a leaf (_render) OR a layout. A layout may declare an _index
// (rendered into its own outlet when the path ends exactly here), a _layout, and _groups
// (pathless layout groups — see ValidateGroup). A layout with none of these is a plain path container.
// _groups is typed loosely here (its precise per-group validation lives in RouteChildren, where the
// recursion has the concrete group types); a named-prop + index-signature shape isn't expressible.
type RouteDescriptor<TPath extends string> =
  | {
      _render: Renderer<TPath>;
      _layout?: never;
      _index?: never;
      _groups?: never;
      _notFound?: never;
      _meta?: unknown;
    }
  | {
      _render?: never;
      _layout?: Layout<TPath>;
      _index?: Renderer<TPath>;
      _groups?: RouteGroups<TPath>;
      _notFound?: Renderer<TPath>;
      _meta?: unknown;
    };

// Validate a _groups tuple: map each group to its validated shape, preserving tuple positions.
type ValidateGroups<
  TPath extends string,
  TGroups,
> = TGroups extends readonly unknown[]
  ? { [Index in keyof TGroups]: ValidateGroup<TPath, TGroups[Index]> }
  : "ERROR: _groups must be an array";

// A layout group is a pathless node: it must carry its own _layout, may carry an _index, and
// its child routes are validated at the PARENT's path (the group adds no segment).
type ValidateGroup<TPath extends string, TGroup> = TGroup extends object
  ? {
      _layout: Layout<TPath>;
      _index?: Renderer<TPath>;
    } & RouteChildren<TPath, Omit<TGroup, "_layout" | "_index">>
  : "ERROR: _groups group must be an object";

// Route children with validation for reserved property names
type RouteChildren<TPath extends string, TInput extends object> = {
  [key in keyof TInput]: key extends "_groups"
    ? ValidateGroups<TPath, TInput[key]>
    : key extends string
      ? key extends keyof RouteDescriptor<TPath>
        ? RouteDescriptor<TPath>[key]
        : key extends `${ReservedPropPrefix}${string}`
          ? `ERROR: ${key} is a reserved key`
          : TInput[key] extends (...args: never[]) => unknown
            ? Renderer<`${TPath}/${key}`>
            : TInput[key] extends {
                  [routerDefinition]: {
                    path: infer TMount;
                    bound: infer TBound;
                  };
                }
              ? [TMount, TBound] extends [`${TPath}/${key}`, never]
                ? TInput[key]
                : "ERROR: subtree must be unbound and mounted at its declared path"
              : RouteInput<
                  `${TPath}/${key}`,
                  TInput[key] extends object ? TInput[key] : never
                >
      : `ERROR: key is not a string`;
};

// The params a link still needs once some are bound: unbound ones stay required, bound ones become
// optional overrides (an explicit per-call value always wins over what was bound).
type RemainingParams<TPath extends string, TBound extends string> = Omit<
  PathParamsObject<TPath>,
  TBound
> &
  Partial<
    Pick<
      PathParamsObject<TPath>,
      Extract<TBound, keyof PathParamsObject<TPath>>
    >
  >;

// A link builder: takes no argument once every param is bound, otherwise the remaining params.
type LinkFn<TPath extends string, TBound extends string> = keyof Omit<
  PathParamsObject<TPath>,
  TBound
> extends never
  ? (args?: RemainingParams<TPath, TBound>) => LinkUrl
  : (args: RemainingParams<TPath, TBound>) => LinkUrl;

// Union-to-intersection, used to merge the child sets of all _groups groups into one object type.
type UnionToIntersection<U> = (
  U extends unknown ? (arg: U) => void : never
) extends (arg: infer I) => void
  ? I
  : never;

// A group's addressable keys are its child routes (everything except its own render fields).
type GroupChildKeys<TGroup> = Exclude<keyof TGroup, "_layout" | "_index">;

// Merge the children of every group in a _groups tuple into a single object type. Groups are
// transparent to addressing — their children sit at the parent's level — so keys must be disjoint.
type MergedGroupChildren<TGroups> = TGroups extends readonly unknown[]
  ? UnionToIntersection<
      {
        [Index in keyof TGroups]: Pick<
          TGroups[Index],
          GroupChildKeys<TGroups[Index]>
        >;
      }[number]
    >
  : object;

type GroupChildrenOf<TInput> = TInput extends { _groups: infer TGroups }
  ? MergedGroupChildren<TGroups>
  : object;

// Every addressable child of a node: its direct (non-reserved) children plus the flattened _groups
// group children. Both are keyed by URL segment and share the node's path.
type ChildInputs<TInput extends object> = Omit<
  TInput,
  `${ReservedPropPrefix}${string}`
> &
  GroupChildrenOf<TInput>;

// Reserved (underscore-prefixed) fields of a node, re-exposed on the router so `_render` / `_layout` /
// etc. stay reachable. Children are deliberately NOT re-exposed here — they come, correctly typed, from
// the mapped block below; re-exposing the raw input would leak a bare-function leaf child as callable.
type ReservedFields<TInput> = Pick<
  TInput,
  Extract<keyof TInput, `${ReservedPropPrefix}${string}`>
>;

// A leaf produced by the bare-function shorthand carries no children of its own.
type LeafRoute = Record<never, never>;

// Runtime state belongs only to this constructed tree. Callbacks and immutable metadata are borrowed.
// --- Runtime node shape ------------------------------------------------------
// The router's runtime representation of a node. The public `Router` type is the user-facing contract;
// this is what the builder/resolver actually walk. Reserved fields are typed so engine code can't
// mistype them; child routes live under the string index (as `unknown`) and are narrowed via getRuntimeNode().
type RuntimeRender = (params: Record<string, string>) => ReactNode;
type RuntimeLayout = (
  outlet: ReactNode,
  params: Record<string, string>,
) => ReactNode;

type RuntimeGroup = {
  _layout: RuntimeLayout;
  _index?: RuntimeRender;
  [childSegment: string]: unknown;
};

type RuntimeNode = {
  [routerDefinition]?: {
    path: string;
    definition: RuntimeNode;
    isBound?: boolean;
  };
  _fullPath: string;
  _parent?: RuntimeNode;
  _render?: RuntimeRender;
  _layout?: RuntimeLayout;
  _index?: RuntimeRender;
  _notFound?: RuntimeRender;
  _groups?: readonly RuntimeGroup[];
  _indexGroup?: { render: RuntimeRender; layout: RuntimeLayout };
  _groupLayoutOf?: Record<string, RuntimeLayout>;
  _meta?: unknown;
  _createLink?: (args?: Record<string, string>) => LinkUrl;
  _bind?: (partial?: Record<string, string>) => unknown;
  [childSegment: string]: unknown;
};

// A distinct "no route matched" signal, kept separate from a legitimate `null` render: a matched route
// that renders nothing must not be mistaken for a 404, and the signal must propagate up past layouts
// (which would otherwise wrap a bare `null` and swallow it) to the nearest `_notFound` or the fallback.
type Resolved = ReactNode | typeof NO_MATCH;

// Snapshot declarations before group hoisting. Composition rebuilds these declarations,
// never a completed tree with parent pointers and already-hoisted children.
function snapshotDefinition(definition: RuntimeNode): RuntimeNode {
  if (definition[routerDefinition]) return definition;

  const snapshot = { ...definition };
  if (definition._groups)
    snapshot._groups = definition._groups.map(
      (group) => snapshotDefinition(group as RuntimeNode) as RuntimeGroup,
    );

  for (const [key, value] of Object.entries(definition)) {
    if (key.startsWith(reservedPropPrefix)) continue;

    const child = getRuntimeNode(value);
    if (child) snapshot[key] = snapshotDefinition(child);
  }

  return snapshot;
}

// Build router output by adding runtime properties
function buildRouterOutput(
  path: string,
  definition: RuntimeNode,
  parent?: RuntimeNode,
): RuntimeNode {
  const fullPath = parent ? `${parent._fullPath}/${path}` : path;
  const subtree = definition[routerDefinition];
  if (subtree?.isBound)
    throw new Error(
      "[router] a bound view cannot be composed as a declaration.",
    );

  if (subtree && subtree.path !== fullPath)
    throw new Error(
      `[router] subtree declared at "${subtree.path}" cannot mount at "${fullPath}".`,
    );

  definition = subtree?.definition ?? definition;

  // Only the new runtime tree receives parents, paths, hoisted children and link builders.
  const node: RuntimeNode = { ...definition };
  if (definition._groups)
    node._groups = definition._groups.map((group) => ({ ...group }));

  node._parent = parent;
  node._fullPath = fullPath;
  node[routerDefinition] = { path: fullPath, definition };
  node._createLink = (args?: Record<string, string>) =>
    createLink(node._fullPath, args || {});
  node._bind = (partial?: Record<string, string>) =>
    bindView(node, partial ?? {});

  hoistRouteGroups(node);

  // The resolver matches the first `:param` child and never backtracks, so a second param sibling
  // (direct or hoisted from a group) is silently unreachable — warn rather than fail quietly.
  const paramChildren = Object.keys(node).filter((key) => key.startsWith(":"));
  if (paramChildren.length > 1) {
    console.warn(
      `[router] node "${node._fullPath}" has multiple param children (${paramChildren.join(", ")}); ` +
        "resolution matches the first only (no backtracking), so the rest are unreachable.",
    );
  }

  for (const [key, childValue] of Object.entries(node)) {
    if (key.startsWith(reservedPropPrefix)) continue;

    // Bare-function child shorthand: `child: (params) => node` is sugar for `child: { _render: fn }`.
    if (typeof childValue === "function") {
      const leaf: RuntimeNode = {
        _fullPath: "",
        _render: childValue as RuntimeRender,
      };
      node[key] = buildRouterOutput(key, leaf, node);
      continue;
    }

    // Anything else non-object (e.g. a stray primitive) is not a route — skip it.
    const child = getRuntimeNode(childValue);
    if (!child) continue;

    node[key] = buildRouterOutput(key, child, node);
  }

  // The public group descriptors also point at fresh runtime children, not caller objects.
  for (const group of node._groups ?? [])
    for (const key of Object.keys(group))
      if (!key.startsWith(reservedPropPrefix)) group[key] = node[key];

  return node;
}

// Flatten `_groups` groups onto the node: each group's children become addressable node children (a
// group adds no URL segment), while the group's wrapper is recorded in `_groupLayoutOf` so resolution
// can wrap those children in it, and a group's `_index` in `_indexGroup`. Hoisted children are then
// built by the normal child loop in buildRouterOutput.
function hoistRouteGroups(node: RuntimeNode): void {
  if (!node._groups) return;

  const groupLayoutOf: Record<string, RuntimeLayout> = {};
  node._groupLayoutOf = groupLayoutOf;

  for (const group of node._groups) {
    const childKeys = Object.keys(group).filter(
      (key) => !key.startsWith(reservedPropPrefix),
    );

    if (childKeys.length <= 1) {
      // A group exists to give one shared layout to several sibling routes; wrapping a single route
      // is redundant — that route can be a plain path carrying its own `_layout`.
      console.warn(
        `[router] _groups group at "${node._fullPath}" wraps ${childKeys.length} child route(s)` +
          `${childKeys.length ? ` (${childKeys.join(", ")})` : ""}; a group with a single child is ` +
          "redundant — express it as a plain path with its own _layout.",
      );
    }

    if (group._index) {
      // Only one thing can render at the node's own path, so at most one group may carry an _index.
      if (node._indexGroup) {
        throw new Error(
          `[router] multiple _groups at "${node._fullPath}" declare an _index; only one group may render at the node's path.`,
        );
      }
      node._indexGroup = {
        render: group._index,
        layout: group._layout,
      };
    }

    for (const key of childKeys) {
      // Group children share the parent's address space, so a key that already exists (a direct child
      // or a child from an earlier group) is an ambiguous route. The type system silently merges the
      // duplicates into a nonsense intersection rather than flagging it, so guard it here.
      if (Object.prototype.hasOwnProperty.call(node, key)) {
        throw new Error(
          `[router] duplicate route "${node._fullPath}/${key}": a _groups group child collides with a direct child or another group. Route keys must be unique within a node.`,
        );
      }

      node[key] = group[key];
      groupLayoutOf[key] = group._layout;
    }
  }
}

// A bound view of a router subtree: `_createLink` merges the pre-supplied params, and descending into
// a child keeps the binding. Lazy (a Proxy) so binding never walks or copies the subtree, and a
// per-call arg always overrides a bound value (bound is spread first).
function bindView(
  node: RuntimeNode,
  params: Readonly<Record<string, string>>,
): RuntimeNode {
  const bound = Object.freeze({ ...params });

  return new Proxy(node, {
    get(target, prop) {
      if (prop === routerDefinition)
        return { ...target[routerDefinition], isBound: true };

      if (prop === "_createLink")
        return (args: Readonly<Record<string, string>> = {}) =>
          createLink(target._fullPath, { ...bound, ...args });
      if (prop === "_bind")
        return (more: Readonly<Record<string, string>> = {}) =>
          bindView(node, { ...bound, ...more });
      if (prop === "_params") return bound;

      const childValue: unknown = Reflect.get(target, prop);
      if (typeof prop === "string" && !prop.startsWith(reservedPropPrefix)) {
        const child = getRuntimeNode(childValue);
        if (child) return bindView(child, bound);
      }

      return childValue;
    },
  });
}

// Create a link with path parameter interpolation.
// Params are always whole `:name` segments, so we interpolate segment-by-segment rather than with a
// regex over the raw string. This avoids two bugs a `replace(/:name/g, value)` approach has: a param
// name that is a prefix of another (`:id` inside `:idType`) being partially eaten, and values that
// contain `String.replace` replacement metacharacters (`$&`, `$1`) being reinterpreted instead of inserted.
function createLink<TPath extends string>(
  path: TPath,
  args: PathParamsObject<TPath>,
) {
  const params = args as Record<string, string>;
  const missing: string[] = [];

  const interpolated = path
    .split("/")
    .map((segment) => {
      if (!segment.startsWith(":")) return segment;

      const name = segment.slice(1);
      const value = params[name];
      // Both undefined and empty are bugs — a path param must be a real, non-empty segment.
      if (value === undefined || value === "") {
        missing.push(name);

        return segment;
      }

      // Encode so values with '/', spaces, '#', '?' stay within one segment (resolver decodes).
      return encodeURIComponent(value);
    })
    .join("/");

  // A link with an unfilled `:param` is always a bug; fail loud rather than emit a broken URL.
  if (missing.length > 0)
    throw new Error(
      `createLink("${path}"): missing value(s) for param(s): ${missing.join(", ")}`,
    );

  // The root node's full path is '' — emit '/' so the link points home, not at the current page.
  return LinkUrl.create(interpolated === "" ? "/" : interpolated);
}

function resolveRouteSegments(
  node: RuntimeNode,
  segments: string[],
  accumulatedParams: Record<string, string>,
  activeRoutes: ActiveRoute[],
): Resolved {
  // Save this boundary so an ancestor 404 can discard failed descendants.
  const chainLength = activeRoutes.length + 1;
  activeRoutes.push({
    template: node._fullPath,
    params: Object.freeze({ ...accumulatedParams }),
    meta: node._meta,
  });

  // No more segments: this node renders — a match, even when the content is legitimately null.
  if (segments.length === 0) {
    if (node._render) return node._render(accumulatedParams);

    // Content rendered at this exact path: a direct _index, or a _groups group's _index wrapped in
    // that group's layout. Either is then placed into this node's own wrapper (if it has one).
    let outlet: ReactNode = null;
    if (node._index) outlet = node._index(accumulatedParams);
    else if (node._indexGroup)
      outlet = node._indexGroup.layout(
        node._indexGroup.render(accumulatedParams),
        accumulatedParams,
      );

    return node._layout ? node._layout(outlet, accumulatedParams) : outlet;
  }

  const [currentSegment, ...remainingSegments] = segments;

  // Exact match first — but never treat a reserved (`_…`) field or a param slot (`:…`) as a literal
  // segment, so engine props (`_parent`, `__proto__`, …) and param keys aren't URL-reachable.
  if (
    !currentSegment.startsWith(reservedPropPrefix) &&
    !currentSegment.startsWith(":")
  ) {
    const exact = Object.prototype.hasOwnProperty.call(node, currentSegment)
      ? getRuntimeNode(node[currentSegment])
      : undefined;
    if (exact) {
      const childResult = resolveRouteSegments(
        exact,
        remainingSegments,
        accumulatedParams,
        activeRoutes,
      );

      return resolveChildResult(
        node,
        currentSegment,
        childResult,
        accumulatedParams,
        activeRoutes,
        chainLength,
      );
    }
  }

  // Parameterized match. Values are decoded (the resolver's counterpart to createLink's encoding).
  for (const [key, childValue] of Object.entries(node)) {
    if (!key.startsWith(":")) continue;

    const child = getRuntimeNode(childValue);
    if (!child) continue;

    // Decode only this parameter, not the entire path or any application callback.
    let decodedSegment: string;
    try {
      decodedSegment = decodeURIComponent(currentSegment);
    } catch (error) {
      if (!(error instanceof URIError)) throw error;

      return renderNotFound(node, accumulatedParams);
    }

    const paramName = key.slice(1);
    const newParams = { ...accumulatedParams, [paramName]: decodedSegment };
    const childResult = resolveRouteSegments(
      child,
      remainingSegments,
      newParams,
      activeRoutes,
    );

    return resolveChildResult(
      node,
      key,
      childResult,
      accumulatedParams,
      activeRoutes,
      chainLength,
    );
  }

  // No child matched this segment.
  return renderNotFound(node, accumulatedParams);
}

// After resolving a matched child: if the subtree below signalled no-match, render this node's
// `_notFound` (or bubble the signal to the next ancestor); otherwise wrap the child's real result.
function resolveChildResult(
  node: RuntimeNode,
  matchedKey: string,
  childResult: Resolved,
  accumulatedParams: Record<string, string>,
  activeRoutes: ActiveRoute[],
  chainLength: number,
): Resolved {
  if (childResult === NO_MATCH) {
    activeRoutes.length = chainLength;

    return renderNotFound(node, accumulatedParams);
  }

  return wrapMatchedChild(node, matchedKey, childResult, accumulatedParams);
}

// Apply the layers that sit above a matched child: first its `_groups` group wrapper (if it came from
// a group), then the node's own `_layout`. Both operate at the node's param scope.
function wrapMatchedChild(
  node: RuntimeNode,
  matchedKey: string,
  childResult: ReactNode,
  accumulatedParams: Record<string, string>,
): ReactNode {
  let result = childResult;

  const groupLayout = node._groupLayoutOf?.[matchedKey];
  if (groupLayout) result = groupLayout(result, accumulatedParams);

  if (node._layout) result = node._layout(result, accumulatedParams);

  return result;
}

// This node's not-found content (inside its own layout, so the 404 keeps the chrome), or NO_MATCH to
// bubble to the nearest ancestor that declares `_notFound` — ultimately the RouterProvider fallback.
function renderNotFound(
  node: RuntimeNode,
  accumulatedParams: Record<string, string>,
): Resolved {
  if (!node._notFound) return NO_MATCH;

  const content = node._notFound(accumulatedParams);

  return node._layout ? node._layout(content, accumulatedParams) : content;
}

// Narrow an addressable child (string-indexed as `unknown`) back to a node.
function getRuntimeNode(value: unknown): RuntimeNode | undefined {
  return typeof value === "object" && value !== null
    ? (value as RuntimeNode)
    : undefined;
}
