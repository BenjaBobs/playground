import {
  resolveLayoutProps,
  gridAlignmentProperties,
  type GridAlignmentValues,
  type LayoutElementProps,
} from "../layout/layoutProps";

import "@src/common/stack/Stack.css";

export type StackProps = LayoutElementProps<GridAlignmentValues>;

export function Stack(props: StackProps) {
  return (
    <div
      {...resolveLayoutProps(props, "stack", gridAlignmentProperties, {
        align: "center",
        alignContent: "center",
        justify: "center",
        justifyItems: "center",
      })}
    />
  );
}
