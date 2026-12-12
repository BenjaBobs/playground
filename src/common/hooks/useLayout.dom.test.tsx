import { expect, test } from "bun:test";
import { StrictMode } from "react";
import { MediaQueries } from "../responsive/MediaQueries";
import { createWindowFake } from "@src/app/environment/WindowLike.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { runWithReactDom } from "@src/testing/runWithReactDom.testing";
import { useLayout } from "./useLayout";

test("viewport subscriptions stay scoped through resize, unmount and Strict Mode remount", async () => {
  // Arrange
  const firstBrowser = createWindowFake();
  const secondBrowser = createWindowFake();
  firstBrowser.resizeTo(720);
  secondBrowser.resizeTo(1400);
  const first = new ServiceRegistry().register(
    MediaQueries,
    new MediaQueries(firstBrowser),
  );
  const second = new ServiceRegistry().register(
    MediaQueries,
    new MediaQueries(secondBrowser),
  );

  try {
    await runWithReactDom(async (client) => {
      async function render(shouldShowFirst: boolean) {
        await client.render(
          <StrictMode>
            {shouldShowFirst && (
              <ServiceProvider services={first}>
                <LayoutLabel />
              </ServiceProvider>
            )}
            <ServiceProvider services={second}>
              <LayoutLabel />
            </ServiceProvider>
          </StrictMode>,
        );
      }

      // Act
      await render(true);

      // Assert
      expect(client.getText()).toBe("baselg");
      expect(firstBrowser.getListenerCount()).toBe(2);
      expect(secondBrowser.getListenerCount()).toBe(2);

      // Act
      await client.update(() => firstBrowser.resizeTo(1024));

      // Assert
      expect(client.getText()).toBe("lglg");

      // Act
      await client.update(() => secondBrowser.resizeTo(768));
      await render(false);
      await client.update(() => firstBrowser.resizeTo(600));

      // Assert
      expect(client.getText()).toBe("md");
      expect(firstBrowser.getListenerCount()).toBe(0);
      expect(secondBrowser.getListenerCount()).toBe(2);

      // Act
      await render(true);

      // Assert
      expect(client.getText()).toBe("basemd");
      expect(firstBrowser.getListenerCount()).toBe(2);

      // Act
      await client.unmount();

      // Assert
      expect(firstBrowser.getListenerCount()).toBe(0);
      expect(secondBrowser.getListenerCount()).toBe(0);
    });
  } finally {
    first.dispose();
    second.dispose();
  }
});

function LayoutLabel() {
  return <span>{useLayout()}</span>;
}
