import { expect, test } from "bun:test";
import { createAppServices } from "./createAppServices";
import { BrowserEnvironment } from "./environment/BrowserEnvironment";
import { createWindowFake } from "./environment/WindowLike.testing";

test("creates fresh registries and environment instances even for the same window", () => {
  // Arrange
  const browser = createWindowFake();

  // Act
  const first = createAppServices(browser);
  const second = createAppServices(browser);

  try {
    const firstEnvironment = first.get(BrowserEnvironment);
    const secondEnvironment = second.get(BrowserEnvironment);

    // Assert
    expect(first).not.toBe(second);
    expect(firstEnvironment).not.toBe(secondEnvironment);
    expect(firstEnvironment.window).toBe(browser);
    expect(secondEnvironment.window).toBe(browser);
    first.assertAllUsed();
    second.assertAllUsed();
  } finally {
    first.dispose();
    second.dispose();
  }
});

test("keeps distinct injected windows independent across teardown", () => {
  // Arrange
  const firstBrowser = createWindowFake("/first");
  const secondBrowser = createWindowFake("/second");

  // Act
  const first = createAppServices(firstBrowser);
  const second = createAppServices(secondBrowser);

  try {
    const firstWindow = first.get(BrowserEnvironment).window;
    const secondWindow = second.get(BrowserEnvironment).window;

    // Assert
    expect(firstWindow).toBe(firstBrowser);
    expect(secondWindow).toBe(secondBrowser);

    // Act
    first.dispose();
    const remainingPathname =
      second.get(BrowserEnvironment).window.location.pathname;

    // Assert
    expect(remainingPathname).toBe("/second");
    second.assertAllUsed();
  } finally {
    first.dispose();
    second.dispose();
  }
});
