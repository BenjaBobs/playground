import { expect, mock, test } from "bun:test";
import { Window } from "happy-dom";
import { createRuntimeFake } from "../../app/environment/RuntimeEnvironment.testing";
import { createWindowFake } from "../../app/environment/WindowLike.testing";
import { AddressBar } from "./AddressBar";

test("URL edits preserve unrelated parts and state; replace and no-op do not add entries", () => {
  // Arrange
  const browser = createWindowFake("/a?q=1#anchor", { saved: 42 });
  const createEntryId = mock(createRuntimeFake().createId);
  const addressBar = new AddressBar(browser, createEntryId);
  const recordChange = mock(() => {});
  const stop = addressBar.subscribe(recordChange);

  try {
    // Act
    addressBar.setPath("/b");
    const entryId = addressBar.__getNavigation().entryId;
    addressBar.setQueryParam("word", "日 & x", "replace");

    // Assert
    expect(addressBar.path).toBe("/b");
    expect(addressBar.hash).toBe("#anchor");
    expect(addressBar.getQueryParam("q")).toBe("1");
    expect(addressBar.getQueryParam("word")).toBe("日 & x");
    expect(browser.history.state).toMatchObject({ saved: 42 });
    expect(browser.history.length).toBe(2);
    expect(addressBar.__getNavigation().entryId).toBe(entryId);
    expect(recordChange).toHaveBeenCalledTimes(2);
    expect(createEntryId).toHaveBeenCalledTimes(2);

    // Act
    addressBar.setUrl(addressBar.getUrl().href);

    // Assert
    expect(recordChange).toHaveBeenCalledTimes(2);
    expect(browser.history.length).toBe(2);

    // Act & Assert
    expect(() => addressBar.setUrl("https://other.test/path")).toThrow(
      "same origin",
    );
    expect(browser.history.length).toBe(2);

    // Act
    addressBar.setUrl("../c?only=2#last", "replace");

    // Assert
    expect(addressBar.getUrl().href).toBe("https://example.test/c?only=2#last");
    expect(browser.history.state).toMatchObject({ saved: 42 });
    expect(browser.history.length).toBe(2);
    expect(createEntryId).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    addressBar.dispose();
  }
});

test("back and forward distinguish repeated URLs and deduplicate traversal events", () => {
  // Arrange
  const browser = createWindowFake("/a");
  const createEntryId = mock(createRuntimeFake().createId);
  const addressBar = new AddressBar(browser, createEntryId);
  const initialEntryId = addressBar.__getNavigation().entryId;
  const recordChange = mock(() => {});
  const stop = addressBar.subscribe(recordChange);

  try {
    // Act
    addressBar.setUrl("/b#target");
    addressBar.setUrl("/a");
    const repeatedEntryId = addressBar.__getNavigation().entryId;
    browser.scrollTo(0, 90);
    browser.history.back();

    // Assert
    expect(addressBar.path).toBe("/b");
    expect(addressBar.__getNavigation().kind).toBe("traverse");
    expect(addressBar.__getNavigation().previousScrollTop).toBe(90);
    expect(recordChange).toHaveBeenCalledTimes(3);

    // Act
    browser.history.back();

    // Assert
    expect(addressBar.__getNavigation().entryId).toBe(initialEntryId);
    expect(initialEntryId).not.toBe(repeatedEntryId);

    // Act
    browser.history.forward();
    browser.history.forward();
    browser.dispatch("hashchange");

    // Assert
    expect(addressBar.__getNavigation().entryId).toBe(repeatedEntryId);
    expect(recordChange).toHaveBeenCalledTimes(6);
    expect(createEntryId).toHaveBeenCalledTimes(3);

    // Act
    browser.history.pushState(null, "", "/a#native");
    browser.dispatch("hashchange");

    // Assert
    expect(addressBar.hash).toBe("#native");
    expect(addressBar.__getNavigation().kind).toBe("push");
    expect(addressBar.__getNavigation().entryId).not.toBe(repeatedEntryId);
    expect(addressBar.__getNavigation().entryId).toBe("entry-4");
    expect(createEntryId).toHaveBeenCalledTimes(4);
  } finally {
    stop();
    addressBar.dispose();
  }
});

// Arrange
test.each([null, 0, false, "saved", [1, 2]].map((state) => ({ state })))(
  "non-record application history state is retained in the reserved envelope: %j",
  (row) => {
    // Arrange
    const browser = createWindowFake("/a", row.state);
    const addressBar = new AddressBar(browser, createRuntimeFake().createId);

    try {
      // Act
      addressBar.setPath("/b");

      // Assert
      expect(browser.history.state).toMatchObject({
        __playgroundNavigation: {
          owner: "playground/router",
          applicationState: row.state,
        },
      });
    } finally {
      addressBar.dispose();
    }
  },
);

test("reserved namespace collisions are rejected without installing listeners", () => {
  // Arrange
  const state = { __playgroundNavigation: "application data" };
  const browser = createWindowFake("/a", state);
  const createEntryId = mock(createRuntimeFake().createId);

  // Act & Assert
  expect(() => new AddressBar(browser, createEntryId)).toThrow(
    "namespace collision",
  );
  expect(createEntryId).not.toHaveBeenCalled();
  expect(browser.history.state).toEqual(state);
  expect(browser.getListenerCount()).toBe(0);
});

test("instances own listeners and scroll mode, not browser History methods", () => {
  // Arrange
  const firstBrowser = createWindowFake();
  const secondBrowser = createWindowFake();
  const pushState = firstBrowser.history.pushState;
  const first = new AddressBar(firstBrowser, createRuntimeFake().createId);
  const second = new AddressBar(secondBrowser, createRuntimeFake().createId);
  const recordScroll = mock(() => {});

  try {
    // Act
    first.claimScrollRestoration();
    first.onScroll(recordScroll);
    firstBrowser.scrollTo(0, 12);
    first.dispose();
    first.dispose();
    firstBrowser.scrollTo(0, 20);
    second.setPath("/independent");

    // Assert
    expect(recordScroll).toHaveBeenCalledTimes(1);
    expect(firstBrowser.history.pushState).toBe(pushState);
    expect(firstBrowser.history.scrollRestoration).toBe("auto");
    expect(firstBrowser.getListenerCount()).toBe(0);
    expect(secondBrowser.getListenerCount()).toBe(2);
    expect(second.path).toBe("/independent");

    // Act & Assert
    expect(() => first.setPath("/closed")).toThrow("disposed");
  } finally {
    first.dispose();
    second.dispose();
  }
});

test("remounts reuse persisted IDs without generating on replace, no-op or traversal", () => {
  // Arrange
  const browser = createWindowFake("/a", { saved: 42 });
  const initial = new AddressBar(browser, createRuntimeFake().createId);
  const createEntryId = mock(() => "fresh-after-remount");
  let remounted: AddressBar | undefined;

  try {
    // Act
    initial.setPath("/b");
    const entryId = initial.__getNavigation().entryId;

    initial.dispose();
    remounted = new AddressBar(browser, createEntryId);

    // Assert
    expect(remounted.__getNavigation().entryId).toBe(entryId);
    expect(createEntryId).not.toHaveBeenCalled();

    // Act
    remounted.setPath("/replacement", "replace");
    remounted.setUrl(remounted.getUrl().href);
    browser.history.back();

    // Assert
    expect(remounted.__getNavigation().entryId).toBe("entry-1");

    // Act
    browser.history.forward();

    // Assert
    expect(remounted.__getNavigation().entryId).toBe(entryId);
    expect(remounted.path).toBe("/replacement");
    expect(browser.history.state).toMatchObject({ saved: 42 });
    expect(browser.history.length).toBe(2);
    expect(createEntryId).not.toHaveBeenCalled();

    // Act
    remounted.setPath("/new");

    // Assert
    expect(remounted.__getNavigation().entryId).toBe("fresh-after-remount");
    expect(createEntryId).toHaveBeenCalledTimes(1);
  } finally {
    remounted?.dispose();
    initial.dispose();
  }
});

test("an injected happy-dom window dispatches real history traversal events", async () => {
  // Arrange
  const browser = new Window({ url: "https://example.test/a" });
  const addressBar = new AddressBar(browser, createRuntimeFake().createId);

  try {
    // Act
    addressBar.setUrl("/b?query=1#fragment");
    browser.history.back();
    await browser.happyDOM.waitUntilComplete();

    // Assert
    expect(addressBar.path).toBe("/a");
    expect(addressBar.__getNavigation().kind).toBe("traverse");

    // Act
    browser.history.forward();
    await browser.happyDOM.waitUntilComplete();

    // Assert
    expect(addressBar.getUrl().href).toBe(
      "https://example.test/b?query=1#fragment",
    );
    expect(addressBar.__getNavigation().kind).toBe("traverse");
  } finally {
    addressBar.dispose();
    await browser.happyDOM.close();
  }
});
