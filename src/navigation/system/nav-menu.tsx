import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Flex } from "../../common/flex/flex";
import { useActiveRoutes } from "./active-route";
import type { LinkUrl } from "./LinkUrl";
import { NavLink } from "./NavLink";
import "./nav-menu.css";

export type RouteMenuMetadata = { label: string; extra?: ReactNode };

export function NavMenu(props: { root: object }) {
  const activeRoutes = useActiveRoutes();
  const [expandedPath, setExpandedPath] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const rootEntries = useMemo(
    () => createMenuEntries(props.root),
    [props.root],
  );
  const activePaths = new Set(activeRoutes.map((route) => route.template));

  useEffect(() => setExpandedPath(null), [activeRoutes]);
  useEffect(() => {
    const nav = navRef.current!;
    const dismissOutside = (event: PointerEvent) => {
      if (!nav.contains(event.target as Node)) setExpandedPath(null);
    };
    nav.ownerDocument.addEventListener("pointerdown", dismissOutside);

    return () =>
      nav.ownerDocument.removeEventListener("pointerdown", dismissOutside);
  }, []);

  const columns: ReactNode[] = [];
  let entries = rootEntries;
  while (entries.length) {
    const current = entries.find((entry) => activePaths.has(entry.path));
    if (columns.length)
      columns.push(
        <span key={`separator-${entries[0].path}`} aria-hidden="true">
          /
        </span>,
      );

    if (!current) {
      columns.push(
        <Flex key="options" className="nav-menu-options">
          {entries.map((entry) => (
            <NavLink key={entry.path} to={entry.to}>
              {entry.label}
            </NavLink>
          ))}
        </Flex>,
      );
      break;
    }

    columns.push(
      <MenuColumn
        key={current.path}
        current={current}
        entries={entries}
        isExpanded={expandedPath === current.path}
        onExpand={setExpandedPath}
      />,
    );

    entries = current.children;
  }

  return (
    <nav
      ref={navRef}
      className="nav-menu"
      aria-label="Main navigation"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setExpandedPath(null);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || expandedPath === null) return;

        event.preventDefault();
        event.stopPropagation();
        navRef.current
          ?.querySelector<HTMLButtonElement>(
            '.nav-menu-count[aria-expanded="true"]',
          )
          ?.focus();
        setExpandedPath(null);
      }}
      onClick={(event) => {
        if (
          (event.target as Element).closest("a") &&
          event.button === 0 &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          !event.altKey
        )
          setExpandedPath(null);
      }}
    >
      {columns}
    </nav>
  );
}

function MenuColumn(props: {
  entries: MenuEntry[];
  current: MenuEntry;
  isExpanded: boolean;
  onExpand: (path: string | null) => void;
}) {
  const choicesId = useId();
  const choices = props.entries.filter((entry) => entry !== props.current);

  return (
    <div
      className="nav-menu-breadcrumb"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && choices.length)
          props.onExpand(props.current.path);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && props.isExpanded)
          props.onExpand(null);
      }}
    >
      <Flex className="nav-menu-current">
        <NavLink to={props.current.to}>{props.current.label}</NavLink>
        {choices.length ? (
          <button
            type="button"
            className="nav-menu-count"
            aria-label={`${props.current.label}: ${props.entries.length} menu items`}
            aria-expanded={props.isExpanded}
            aria-controls={choicesId}
            onClick={() =>
              props.onExpand(props.isExpanded ? null : props.current.path)
            }
          >
            <sup>{props.entries.length}</sup>
          </button>
        ) : (
          <sup className="nav-menu-single-count">1</sup>
        )}
        {props.current.extra}
      </Flex>
      {choices.length > 0 && (
        <div
          id={choicesId}
          className="nav-menu-choices"
          aria-hidden={!props.isExpanded}
        >
          {choices.map((entry) => (
            <NavLink
              key={entry.path}
              to={entry.to}
              tabIndex={props.isExpanded ? undefined : -1}
            >
              {entry.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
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
