import { createRef } from "react";
import { Flex, type FlexProps } from "../flex/flex";
import { Grid, GridItem } from "../grid/Grid";
import { Stack } from "../stack/Stack";

// Checked by bun check; not rendered as runtime tests.
void checkTypes;

function checkTypes() {
  const ref = createRef<HTMLDivElement>();
  const examples = (
    <>
      <Flex
        ref={ref}
        direction="column"
        direction:md="row"
        gap:lg="1rem"
        aria-label="Group"
        onKeyDown={(event) => event.currentTarget.focus()}
      />
      <Grid cols="1fr" cols:lg="1fr 1fr">
        <GridItem col={1} row:md="span 2" />
      </Grid>
      <Stack textAlign:lg="center" pad:md={8} style={{ "--accent": "blue" }} />
    </>
  );

  // @ts-expect-error Unsupported breakpoint suffix.
  const wrongBreakpoint = { "gap:xl": 8 } satisfies FlexProps;
  // @ts-expect-error Unsupported breakpoint attribute in JSX too.
  const wrongJsxBreakpoint = <Flex gap:xl={8} />;
  // @ts-expect-error The ordinary prop is base; there is no :base spelling.
  const wrongBase = { "gap:base": 8 } satisfies FlexProps;
  // @ts-expect-error Invalid responsive direction.
  const wrongDirection = <Flex direction:md="diagonal" />;
  // @ts-expect-error CSS-wide keywords must use native style or className.
  const keyword = <Flex direction="inherit" />;
  // @ts-expect-error Direction flags were replaced rather than retained.
  const oldFlag = <Flex down />;
  // @ts-expect-error A div ref must refer to a div.
  const wrongRef = <Stack ref={createRef<HTMLButtonElement>()} />;
  // @ts-expect-error Placement belongs to the item; direction is flex-only.
  const wrongGridProp = <Grid direction="column" />;

  return [
    examples,
    wrongBreakpoint,
    wrongJsxBreakpoint,
    wrongBase,
    wrongDirection,
    keyword,
    oldFlag,
    wrongRef,
    wrongGridProp,
  ];
}
