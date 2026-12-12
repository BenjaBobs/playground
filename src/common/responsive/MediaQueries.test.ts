import { expect, test } from "bun:test";
import { createWindowFake } from "@src/app/environment/WindowLike.testing";
import { MediaQueries } from "./MediaQueries";
import { LayoutViewport, layoutBreakpoints } from "./LayoutViewport";

test("pools native listeners and releases independent subscriptions, including duplicate callbacks", () => {
  // Arrange
  const browser = createWindowFake();
  browser.resizeTo(700);
  const queries = new MediaQueries(browser);
  const store = queries.get(layoutBreakpoints.md);
  let notifications = 0;
  const notify = () => notifications++;

  // Act
  const unsubscribeFirst = store.subscribe(notify);
  const unsubscribeSecond = queries.get(layoutBreakpoints.md).subscribe(notify);
  browser.resizeTo(750);

  // Assert
  expect(browser.getListenerCount()).toBe(1);
  expect(store.getSnapshot()).toBe(false);
  expect(notifications).toBe(0);

  // Act
  browser.resizeTo(768);
  unsubscribeFirst();
  unsubscribeFirst();
  browser.resizeTo(767);

  // Assert
  expect(notifications).toBe(3);
  expect(browser.getListenerCount()).toBe(1);

  // Act
  unsubscribeSecond();
  browser.resizeTo(900);

  // Assert
  expect(browser.getListenerCount()).toBe(0);
  expect(notifications).toBe(3);
  expect(store.getSnapshot()).toBe(true);

  // Act
  const unsubscribeAgain = store.subscribe(notify);
  browser.resizeTo(700);
  queries.dispose();
  queries.dispose();
  unsubscribeAgain();
  browser.resizeTo(900);

  // Assert
  expect(notifications).toBe(4);
  expect(browser.getListenerCount()).toBe(0);
  expect(() => queries.get(layoutBreakpoints.md)).toThrow("disposed");
  expect(() => store.subscribe(notify)).toThrow("disposed");
});

test("viewport classes initialize synchronously, cascade in both directions and clean up without touching other classes", () => {
  // Arrange
  const browser = createWindowFake();
  browser.resizeTo(767);
  const queries = new MediaQueries(browser);
  const classes = new Set(["theme"]);
  const viewport = new LayoutViewport(queries, {
    toggle(name, force) {
      if (force) classes.add(name);
      else classes.delete(name);

      return classes.has(name);
    },
    remove: (...names) => names.forEach((name) => classes.delete(name)),
  });

  try {
    // Act
    viewport.initialize();
    viewport.initialize();

    // Assert
    expect([...classes]).toEqual(["theme"]);
    expect(browser.getListenerCount()).toBe(2);

    // Act
    browser.resizeTo(768);

    // Assert
    expect([...classes]).toEqual(["theme", "layout-md"]);

    // Act
    browser.resizeTo(1024);

    // Assert
    expect([...classes]).toEqual(["theme", "layout-md", "layout-lg"]);

    // Act
    browser.resizeTo(1023);

    // Assert
    expect([...classes]).toEqual(["theme", "layout-md"]);

    // Act
    viewport.dispose();
    viewport.dispose();
    browser.resizeTo(1200);

    // Assert
    expect([...classes]).toEqual(["theme"]);
    expect(browser.getListenerCount()).toBe(0);

    // Act
    viewport.initialize();

    // Assert
    expect([...classes]).toEqual(["theme", "layout-md", "layout-lg"]);
  } finally {
    viewport.dispose();
    queries.dispose();
  }
});
