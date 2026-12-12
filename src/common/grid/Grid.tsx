import type { CSSProperties } from "react";
import {
  resolveLayoutProps,
  gridAlignmentProperties,
  type GridAlignmentValues,
  type LayoutProperties,
  type LocalValue,
  type LayoutElementProps,
  type LayoutValues,
} from "../layout/layoutProps";
import "./Grid.css";

export const gridProperties = {
  ...gridAlignmentProperties,
  cols: ["grid-template-columns", true],
  rows: ["grid-template-rows", true],
} as const satisfies LayoutProperties<GridValues>;

type GridValues = GridAlignmentValues & {
  cols?: LocalValue<CSSProperties["gridTemplateColumns"]>;
  rows?: LocalValue<CSSProperties["gridTemplateRows"]>;
};

export type GridProps = LayoutElementProps<GridValues>;
export type GridItemProps = LayoutElementProps<LayoutValues>;

export function Grid(props: GridProps) {
  return <div {...resolveLayoutProps(props, "grid", gridProperties)} />;
}

export function GridItem(props: GridItemProps) {
  return <div {...resolveLayoutProps(props, "grid-item")} />;
}
