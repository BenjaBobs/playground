import type { ComponentPropsWithRef, CSSProperties } from "react";
import "./layout.css";

const cssWideKeywords: ReadonlySet<string> = new Set<
  NonNullable<CSSProperties["all"]>
>(["-moz-initial", "inherit", "initial", "unset", "revert", "revert-layer"]);

export const layoutProperties = {
  gap: ["gap", true],
  pad: ["padding", true],
  margin: ["margin", true],
  width: ["width", true],
  height: ["height", true],
  minWidth: ["min-width", true],
  minHeight: ["min-height", true],
  maxWidth: ["max-width", true],
  maxHeight: ["max-height", true],
  color: ["color", false],
  textAlign: ["text-align", false],
  bg: ["background", false],
  border: ["border", true],
  borderRadius: ["border-radius", true],
  overflow: ["overflow", false],
  opacity: ["opacity", false],
  flexGrow: ["flex-grow", false],
  flexShrink: ["flex-shrink", false],
  flexBasis: ["flex-basis", true],
  alignSelf: ["align-self", false],
  justifySelf: ["justify-self", false],
  order: ["order", false],
  col: ["grid-column", false],
  row: ["grid-row", false],
} as const satisfies LayoutProperties<LayoutValues>;

export const containerProperties = {
  ...layoutProperties,
  align: ["align-items", false],
  alignContent: ["align-content", false],
  justify: ["justify-content", false],
} as const satisfies LayoutProperties<ContainerValues>;

export const gridAlignmentProperties = {
  ...containerProperties,
  justifyItems: ["justify-items", false],
} as const satisfies LayoutProperties<GridAlignmentValues>;

export type LayoutProperties<Values> = Record<
  keyof Values,
  readonly [string, boolean]
>;

export type LayoutValues = {
  gap?: LocalValue<CSSProperties["gap"]>;
  pad?: LocalValue<CSSProperties["padding"]>;
  margin?: LocalValue<CSSProperties["margin"]>;
  width?: LocalValue<CSSProperties["width"]>;
  height?: LocalValue<CSSProperties["height"]>;
  minWidth?: LocalValue<CSSProperties["minWidth"]>;
  minHeight?: LocalValue<CSSProperties["minHeight"]>;
  maxWidth?: LocalValue<CSSProperties["maxWidth"]>;
  maxHeight?: LocalValue<CSSProperties["maxHeight"]>;
  color?: LocalValue<CSSProperties["color"]>;
  textAlign?: LocalValue<CSSProperties["textAlign"]>;
  bg?: LocalValue<CSSProperties["background"]>;
  border?: LocalValue<CSSProperties["border"]>;
  borderRadius?: LocalValue<CSSProperties["borderRadius"]>;
  overflow?: LocalValue<CSSProperties["overflow"]>;
  opacity?: LocalValue<CSSProperties["opacity"]>;
  flexGrow?: LocalValue<CSSProperties["flexGrow"]>;
  flexShrink?: LocalValue<CSSProperties["flexShrink"]>;
  flexBasis?: LocalValue<CSSProperties["flexBasis"]>;
  alignSelf?: LocalValue<CSSProperties["alignSelf"]>;
  justifySelf?: LocalValue<CSSProperties["justifySelf"]>;
  order?: LocalValue<CSSProperties["order"]>;
  col?: LocalValue<CSSProperties["gridColumn"]>;
  row?: LocalValue<CSSProperties["gridRow"]>;
};

export type ContainerValues = LayoutValues & {
  align?: LocalValue<CSSProperties["alignItems"]>;
  alignContent?: LocalValue<CSSProperties["alignContent"]>;
  justify?: LocalValue<CSSProperties["justifyContent"]>;
};

export type GridAlignmentValues = ContainerValues & {
  justifyItems?: LocalValue<CSSProperties["justifyItems"]>;
};

export type ResponsiveValues<Values> = Values & {
  [Name in keyof Values & string as `${Name}:md` | `${Name}:lg`]?: Values[Name];
};

export type LayoutStyle = CSSProperties & {
  [Name: `--${string}`]: string | number | undefined;
};

export type LayoutElementProps<Values> = Omit<
  ComponentPropsWithRef<"div">,
  keyof ResponsiveValues<Values> | "style"
> &
  ResponsiveValues<Values> & { style?: LayoutStyle };

/**
 * Partition styling props from native div props. Only custom properties are
 * written inline; the stylesheet owns actual property declarations and ranges.
 */
export function resolveLayoutProps(
  props: object,
  baseClass: string,
  properties: LayoutProperties<Record<string, unknown>> = layoutProperties,
  defaults: Partial<GridAlignmentValues> = {},
): ComponentPropsWithRef<"div"> & { style: LayoutStyle } {
  const supplied: Record<string, unknown> = { ...props };
  for (const [name, value] of Object.entries(defaults))
    if (supplied[name] === undefined) supplied[name] = value;

  const elementProps: Record<string, unknown> = {};
  const classes = new Set([baseClass]);
  const variables: LayoutStyle = {};
  for (const [name, value] of Object.entries(supplied)) {
    if (name === "className" || name === "style") continue;

    const [property, breakpoint, extra] = name.split(":");
    if (!Object.prototype.hasOwnProperty.call(properties, property)) {
      elementProps[name] = value;
      continue;
    }

    if (
      extra !== undefined ||
      (breakpoint !== undefined && breakpoint !== "md" && breakpoint !== "lg")
    )
      throw new TypeError(`Unsupported layout breakpoint in "${name}"`);
    if (value === undefined) continue;

    const [cssProperty, isLength] = properties[property];
    const marker = `layout-${cssProperty}`;
    classes.add(marker);
    variables[`--${marker}${breakpoint ? `-${breakpoint}` : ""}`] =
      serializeLayoutValue(name, value, isLength);
  }

  if (supplied.className) classes.add(String(supplied.className));

  // The key partition above preserves native attributes, children, events and
  // React 19 refs. The cast only bridges TypeScript's dynamic object indexing.
  return {
    ...elementProps,
    className: [...classes].join(" "),
    style: { ...variables, ...(supplied.style as LayoutStyle | undefined) },
  };
}

function serializeLayoutValue(
  name: string,
  value: unknown,
  isLength: boolean,
): string {
  if (typeof value === "number" && Number.isFinite(value))
    return isLength ? `${value}px` : String(value);

  if (typeof value === "string" && value.trim()) {
    const keyword = value.trim().toLowerCase();
    if (!cssWideKeywords.has(keyword)) return value;
  }

  throw new TypeError(
    `Invalid layout value for "${name}"; use a finite number or CSS value, not a CSS-wide keyword`,
  );
}

export type LocalValue<T> = Exclude<T, NonNullable<CSSProperties["all"]>>;
