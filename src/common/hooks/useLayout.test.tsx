import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MediaQueries } from "../responsive/MediaQueries";
import { createWindowFake } from "@src/app/environment/WindowLike.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { useLayout } from "./useLayout";

// Arrange
test.each([
  [767, "base"],
  [768, "md"],
  [1023, "md"],
  [1024, "lg"],
] as const)("classifies width %i without browser globals", (width, layout) => {
  const browser = createWindowFake();
  browser.resizeTo(width);
  const services = new ServiceRegistry().register(
    MediaQueries,
    new MediaQueries(browser),
  );

  try {
    // Act
    const markup = renderToStaticMarkup(
      <ServiceProvider services={services}>
        <LayoutLabel />
      </ServiceProvider>,
    );

    // Assert
    expect(typeof window).toBe("undefined");
    expect(markup).toBe(`<span>${layout}</span>`);
    expect(browser.getListenerCount()).toBe(0);
  } finally {
    services.dispose();
  }
});

function LayoutLabel() {
  return <span>{useLayout()}</span>;
}
