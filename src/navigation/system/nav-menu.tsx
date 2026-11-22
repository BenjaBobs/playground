import { useMemo, type ReactNode } from "react";
import { Flex } from "../../common/flex/flex";
import { useActiveRoutes } from "./active-route";
import type { LinkUrl } from "./LinkUrl";
import { NavLink } from "./NavLink";
import "./nav-menu.css";

export type RouteMenuMetadata = { label: string; extra?: ReactNode };

export function NavMenu(props: { root: object }) {
  const activeRoutes = useActiveRoutes();
  const rootEntries = useMemo(
    () => createMenuEntries(props.root),
    [props.root],
  );

  const activePaths = new Set(activeRoutes.map((route) => route.template));

  const columns: MenuEntry[][] = [];
  let entries = rootEntries;
  while (entries.length) {
    columns.push(entries);

    const current = entries.find((entry) => activePaths.has(entry.path));
    if (!current) break;

    entries = current.children;
  }

  return (
    <nav className="nav-menu" aria-label="Main navigation">
      <Flex right gap={4} pad={4}>
        {columns.map((column, index) => (
          <MenuColumn
            key={column[0].path}
            entries={column}
            activePaths={activePaths}
            shouldShowSeparator={index > 0}
          />
        ))}
      </Flex>
    </nav>
  );
}

function MenuColumn(props: {
  entries: MenuEntry[];
  activePaths: ReadonlySet<string>;
  shouldShowSeparator: boolean;
}) {
  const hasActiveEntry = props.entries.some((entry) =>
    props.activePaths.has(entry.path),
  );

  return (
    <>
      {props.shouldShowSeparator && <span>/</span>}
      <Flex
        down={hasActiveEntry}
        className={hasActiveEntry ? "nav-menu-breadcrumb" : undefined}
        style={{ "--route-count": "'" + props.entries.length + "'" }}
      >
        {props.entries.map((entry) => {
          const isActive = props.activePaths.has(entry.path);
          const className = hasActiveEntry
            ? isActive
              ? "nav-menu-branch-taken"
              : "nav-menu-branch-not-taken"
            : "nav-menu-option";

          return (
            <div key={entry.path} className={className}>
              <NavLink
                to={entry.to}
                shouldPreventInstantTouchClick={hasActiveEntry}
              >
                {entry.label}
              </NavLink>
              {isActive && entry.extra}
            </div>
          );
        })}
      </Flex>
    </>
  );
}

function createMenuEntries(root: object): MenuEntry[] {
  const entries: MenuEntry[] = [];
  for (const [key, value] of Object.entries(root)) {
    if (key.startsWith("_") || typeof value !== "object" || value === null)
      continue;

    const path: unknown = Reflect.get(value, "_fullPath");
    const createLink: unknown = Reflect.get(value, "_createLink");
    const metadata: unknown = Reflect.get(value, "_meta");
    if (
      typeof path !== "string" ||
      typeof createLink !== "function" ||
      !isMenuMetadata(metadata)
    )
      continue;

    // Application menu nodes are static routes; their supplied builder returns the typed link.
    const to: LinkUrl = createLink();
    entries.push({
      path,
      to,
      label: metadata.label,
      extra: metadata.extra,
      children: createMenuEntries(value),
    });
  }

  return entries;
}

function isMenuMetadata(value: unknown): value is RouteMenuMetadata {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "label") === "string"
  );
}

type MenuEntry = {
  path: string;
  to: LinkUrl;
  label: string;
  extra?: ReactNode;
  children: MenuEntry[];
};
