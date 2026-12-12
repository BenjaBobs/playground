import { expect, test } from "bun:test";
import { StrictMode } from "react";
import { createWindowFake } from "@src/app/environment/WindowLike.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { runWithReactDom } from "@src/testing/runWithReactDom.testing";
import { Flex } from "../flex/flex";
import { MediaQueries } from "../responsive/MediaQueries";
import {
  LayoutViewport,
  layoutBreakpoints,
} from "../responsive/LayoutViewport";
import { useMediaQuery } from "./useMediaQuery";

test("behavior shares the viewport pool while presentation needs no React commits on resize", async () => {
  // Arrange
  const browser = createWindowFake();
  browser.resizeTo(700);
  const queries = new MediaQueries(browser);
  const services = new ServiceRegistry().register(MediaQueries, queries);
  let presentationRenders = 0;
  let behaviorRenders = 0;
  function Presentation() {
    presentationRenders++;

    return <Flex direction="column" direction:md="row" gap={0} gap:lg={24} />;
  }
  function Behavior() {
    behaviorRenders++;
    const isMedium = useMediaQuery(layoutBreakpoints.md);

    return <span>{isMedium ? "medium" : "small"}</span>;
  }

  try {
    await runWithReactDom(async (client) => {
      const viewport = new LayoutViewport(queries, document.body.classList);
      viewport.initialize();

      try {
        // Act
        await client.render(
          <StrictMode>
            <ServiceProvider services={services}>
              <Presentation />
              <Behavior />
              <Behavior />
            </ServiceProvider>
          </StrictMode>,
        );
        const initialPresentationRenders = presentationRenders;
        const initialBehaviorRenders = behaviorRenders;
        await client.update(() => browser.resizeTo(750));

        // Assert
        expect(browser.getListenerCount()).toBe(2);
        expect(behaviorRenders).toBe(initialBehaviorRenders);
        expect(client.getText()).toBe("smallsmall");

        // Act
        await client.update(() => browser.resizeTo(1024));

        // Assert
        expect(client.getText()).toBe("mediummedium");
        expect(document.body.classList.contains("layout-md")).toBe(true);
        expect(document.body.classList.contains("layout-lg")).toBe(true);
        expect(presentationRenders).toBe(initialPresentationRenders);

        // Act
        await client.unmount();

        // Assert: viewport listeners survive React subscriber disposal.
        expect(browser.getListenerCount()).toBe(2);
      } finally {
        viewport.dispose();
      }

      // Assert
      expect(browser.getListenerCount()).toBe(0);
    });
  } finally {
    services.dispose();
    queries.dispose();
  }
});
