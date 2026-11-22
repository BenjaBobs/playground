import { expect, test } from "bun:test";
import { BrowserEnvironment, type WindowLike } from "./BrowserEnvironment";
import { createWindowFake } from "./WindowLike.testing";

test("stores the supplied window without reading it or attaching listeners", () => {
  // Arrange
  let reads = 0;
  const browser = new Proxy(createWindowFake(), {
    get(target, key, receiver) {
      reads++;
      return Reflect.get(target, key, receiver);
    },
  });

  // Act
  const environment = new BrowserEnvironment(browser);

  // Assert
  expect(environment.window).toBe(browser);
  expect(reads).toBe(0);
});

test("imports and constructs without browser globals", () => {
  // Arrange
  const browser = createWindowFake("/first");

  // Act
  const environment = new BrowserEnvironment(browser);

  // Assert
  expect(typeof window).toBe("undefined");
  expect(typeof document).toBe("undefined");
  expect(environment.window.location.pathname).toBe("/first");
});

test("retains owning objects and method receivers without wrapping", () => {
  // Arrange
  const browser = createWindowFake();
  let historyReceiver: unknown;
  let windowReceiver: unknown;
  browser.history.pushState = function () {
    historyReceiver = this;
  };
  browser.scrollTo = function () {
    windowReceiver = this;
  };
  const environment = new BrowserEnvironment(browser);

  // Act
  environment.window.history.pushState(null, "", "/next");
  environment.window.scrollTo(0, 10);

  // Assert
  expect(historyReceiver).toBe(browser.history);
  expect(windowReceiver).toBe(browser);
});

void checkTypes;

// Compile-time compatibility only; no ambient window is read.
function checkTypes(browser: Window) {
  const structural: WindowLike = browser;
  return new BrowserEnvironment(structural);
}
