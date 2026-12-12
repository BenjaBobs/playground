import type { CSSProperties } from "react";
import {
  resolveLayoutProps,
  containerProperties,
  type ContainerValues,
  type LayoutProperties,
  type LocalValue,
  type LayoutElementProps,
} from "../layout/layoutProps";
import "@src/common/flex/flex.css";

export const flexProperties = {
  ...containerProperties,
  direction: ["flex-direction", false],
  wrap: ["flex-wrap", false],
} as const satisfies LayoutProperties<FlexValues>;

type FlexValues = ContainerValues & {
  direction?: LocalValue<CSSProperties["flexDirection"]>;
  wrap?: LocalValue<CSSProperties["flexWrap"]>;
};

export type FlexProps = LayoutElementProps<FlexValues>;

export function Flex(props: FlexProps) {
  return <div {...resolveLayoutProps(props, "flex", flexProperties)} />;
}
