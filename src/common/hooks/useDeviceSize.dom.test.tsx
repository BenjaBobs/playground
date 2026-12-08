import { expect, test } from "bun:test";
import { act, StrictMode } from "react";
import { BrowserEnvironment } from "@src/app/environment/BrowserEnvironment";
import { createWindowFake } from "@src/app/environment/WindowLike.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { runWithReactDom } from "@src/testing/runWithReactDom.testing";
import { useDevice } from "./useDeviceSize";

test("viewport subscriptions stay scoped through resize, unmount and Strict Mode remount", async () => {
  // Arrange
  const firstBrowser = createWindowFake();
  const secondBrowser = createWindowFake();
  firstBrowser.resizeTo(720);
  secondBrowser.resizeTo(1400);
  const first = new ServiceRegistry().register(
    BrowserEnvironment,
    new BrowserEnvironment(firstBrowser),
  );
  const second = new ServiceRegistry().register(
    BrowserEnvironment,
    new BrowserEnvironment(secondBrowser),
  );

  try {
    await runWithReactDom((client) => {
      function render(shouldShowFirst: boolean) {
        client.render(
          <StrictMode>
            {shouldShowFirst && (
              <ServiceProvider services={first}>
                <DeviceLabel />
              </ServiceProvider>
            )}
            <ServiceProvider services={second}>
              <DeviceLabel />
            </ServiceProvider>
          </StrictMode>,
        );
      }

      // Act
      render(true);

      // Assert
      expect(client.getText()).toBe("mobiledesktop");
      expect(firstBrowser.getListenerCount()).toBe(1);
      expect(secondBrowser.getListenerCount()).toBe(1);

      // Act
      act(() => firstBrowser.resizeTo(2000));

      // Assert
      expect(client.getText()).toBe("desktopBigdesktop");

      // Act
      act(() => secondBrowser.resizeTo(768));
      render(false);
      act(() => firstBrowser.resizeTo(600));

      // Assert
      expect(client.getText()).toBe("mobile");
      expect(firstBrowser.getListenerCount()).toBe(0);
      expect(secondBrowser.getListenerCount()).toBe(1);

      // Act
      render(true);

      // Assert
      expect(client.getText()).toBe("mobilemobile");
      expect(firstBrowser.getListenerCount()).toBe(1);

      // Act
      client.unmount();

      // Assert
      expect(firstBrowser.getListenerCount()).toBe(0);
      expect(secondBrowser.getListenerCount()).toBe(0);
    });
  } finally {
    first.dispose();
    second.dispose();
  }
});

function DeviceLabel() {
  return <span>{useDevice()}</span>;
}
