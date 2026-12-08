import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { BrowserEnvironment } from "@src/app/environment/BrowserEnvironment";
import { createWindowFake } from "@src/app/environment/WindowLike.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { useDevice } from "./useDeviceSize";

// Arrange
test.each([
  [768, "mobile"],
  [769, "tablet"],
  [1024, "tablet"],
  [1025, "desktop"],
  [1920, "desktop"],
  [1921, "desktopBig"],
] as const)("classifies width %i without browser globals", (width, device) => {
  const browser = createWindowFake();
  browser.resizeTo(width);
  const services = new ServiceRegistry().register(
    BrowserEnvironment,
    new BrowserEnvironment(browser),
  );

  try {
    // Act
    const markup = renderToStaticMarkup(
      <ServiceProvider services={services}>
        <DeviceLabel />
      </ServiceProvider>,
    );

    // Assert
    expect(typeof window).toBe("undefined");
    expect(markup).toBe(`<span>${device}</span>`);
    expect(browser.getListenerCount()).toBe(0);
  } finally {
    services.dispose();
  }
});

function DeviceLabel() {
  return <span>{useDevice()}</span>;
}
