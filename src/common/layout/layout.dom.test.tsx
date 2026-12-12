import { expect, test } from "bun:test";
import { act, createRef } from "react";
import { withTestClient } from "@src/testing/runWithReactDom.testing";
import { Flex } from "../flex/flex";
import { Grid, GridItem } from "../grid/Grid";
import { Stack } from "../stack/Stack";

test(
  "primitives forward div refs, attributes and events and remove stale responsive values on rerender",
  withTestClient(async (client) => {
    // Arrange
    const flexRef = createRef<HTMLDivElement>();
    const gridRef = createRef<HTMLDivElement>();
    const itemRef = createRef<HTMLDivElement>();
    const stackRef = createRef<HTMLDivElement>();
    let keyPresses = 0;

    // Act
    await client.render(
      <Flex
        ref={flexRef}
        id="outer"
        aria-label="Layout"
        tabIndex={0}
        onKeyDown={() => keyPresses++}
        direction="column"
        direction:md="row"
        gap={8}
        gap:lg={24}
        style={{ gap: 3 }}
      >
        <Grid
          ref={gridRef}
          data-layout="grid"
          cols="1fr 2fr"
          cols:lg="repeat(3, 1fr)"
          gap="8px 12px"
        >
          <GridItem ref={itemRef} col={2} row:md="1 / 3" pad={0}>
            Item
          </GridItem>
        </Grid>
        <Stack
          ref={stackRef}
          className="overlay"
          align:md="start"
          style={{ opacity: 0.5 }}
        >
          <span>First</span>
          <span>Second</span>
        </Stack>
      </Flex>,
    );
    act(() =>
      flexRef.current!.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      ),
    );

    // Assert
    expect(keyPresses).toBe(1);
    expect(flexRef.current?.getAttribute("aria-label")).toBe("Layout");
    expect(flexRef.current?.style.gap).toBe("3px");
    expect(flexRef.current?.hasAttribute("direction:md")).toBe(false);
    expect(gridRef.current?.dataset.layout).toBe("grid");
    expect(gridRef.current?.style.getPropertyValue("--layout-gap")).toBe(
      "8px 12px",
    );
    expect(
      itemRef.current?.style.getPropertyValue("--layout-grid-column"),
    ).toBe("2");
    expect(
      stackRef.current?.style.getPropertyValue("--layout-align-items"),
    ).toBe("center");
    expect(
      stackRef.current?.style.getPropertyValue("--layout-align-items-md"),
    ).toBe("start");
    expect(stackRef.current?.classList.contains("overlay")).toBe(true);
    const originalElement = flexRef.current;

    // Act
    await client.render(
      <Flex ref={flexRef} direction:md="row">
        Updated
      </Flex>,
    );

    // Assert
    expect(flexRef.current).toBe(originalElement);
    expect(flexRef.current?.style.getPropertyValue("--layout-gap")).toBe("");
    expect(flexRef.current?.style.getPropertyValue("--layout-gap-lg")).toBe("");
    expect(
      flexRef.current?.style.getPropertyValue("--layout-flex-direction"),
    ).toBe("");
    expect(
      flexRef.current?.style.getPropertyValue("--layout-flex-direction-md"),
    ).toBe("row");
    expect(flexRef.current?.classList.contains("layout-gap")).toBe(false);
    expect(gridRef.current).toBeNull();
    expect(stackRef.current).toBeNull();
    expect(client.getText()).toBe("Updated");

    // Act
    await client.unmount();

    // Assert
    expect(flexRef.current).toBeNull();
  }),
);
