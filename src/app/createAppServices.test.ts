import { expect, mock, test } from "bun:test";
import { createRuntimeFake } from "./environment/RuntimeEnvironment.testing";
import { createAppServices } from "./createAppServices";
import { BrowserEnvironment } from "./environment/BrowserEnvironment";
import { RuntimeEnvironment } from "./environment/RuntimeEnvironment";
import { AddressBar } from "../navigation/system/AddressBar";
import { JapaneseSettings } from "../japanese/japanese-settings";
import { KanaTyperGame } from "../japanese/exercises/kana-typer/KanaTyperGame";
import { MediaQueries } from "../common/responsive/MediaQueries";
import { createWindowFake } from "./environment/WindowLike.testing";

test("creates fresh registries and services even for the same window", () => {
  // Arrange
  const browser = createWindowFake();
  const firstRuntime = createRuntimeFake();
  const secondRuntime = {
    ...createRuntimeFake(),
    createId: mock(() => "second-app-entry"),
  };

  // Act
  const first = createAppServices(browser, firstRuntime);
  const second = createAppServices(browser, secondRuntime);

  try {
    const firstEnvironment = first.get(BrowserEnvironment);
    const secondEnvironment = second.get(BrowserEnvironment);

    // Assert
    expect(first).not.toBe(second);
    expect(firstEnvironment).not.toBe(secondEnvironment);
    expect(firstEnvironment.window).toBe(browser);
    expect(secondEnvironment.window).toBe(browser);
    expect(first.get(RuntimeEnvironment)).toBe(firstRuntime);
    expect(second.get(RuntimeEnvironment)).toBe(secondRuntime);
    expect(first.get(AddressBar)).not.toBe(second.get(AddressBar));
    expect(first.get(JapaneseSettings)).not.toBe(second.get(JapaneseSettings));
    expect(first.get(KanaTyperGame)).not.toBe(second.get(KanaTyperGame));

    expect(first.get(AddressBar).__getNavigation().entryId).toBe(
      second.get(AddressBar).__getNavigation().entryId,
    );
    expect(secondRuntime.createId).not.toHaveBeenCalled();

    expect(first.get(MediaQueries)).not.toBe(second.get(MediaQueries));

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
  const first = createAppServices(firstBrowser, createRuntimeFake());
  const second = createAppServices(secondBrowser, createRuntimeFake());

  try {
    const firstWindow = first.get(BrowserEnvironment).window;
    const secondWindow = second.get(BrowserEnvironment).window;
    const firstAddressBar = first.get(AddressBar);
    const secondAddressBar = second.get(AddressBar);

    // Assert
    expect(firstWindow).toBe(firstBrowser);
    expect(secondWindow).toBe(secondBrowser);

    expect(firstAddressBar.__getNavigation().entryId).toBe("entry-1");
    expect(secondAddressBar.__getNavigation().entryId).toBe("entry-1");

    // Act
    firstAddressBar.setPath("/first/next");

    // Assert
    expect(firstAddressBar.__getNavigation().entryId).toBe("entry-2");
    expect(secondAddressBar.__getNavigation().entryId).toBe("entry-1");

    // Act
    first.dispose();
    const remainingPathname =
      second.get(BrowserEnvironment).window.location.pathname;

    // Assert
    expect(remainingPathname).toBe("/second");

    // Act
    secondAddressBar.setPath("/second/next");

    // Assert
    expect(secondAddressBar.__getNavigation().entryId).toBe("entry-2");

    second.get(MediaQueries);
    second.get(RuntimeEnvironment);
    second.get(JapaneseSettings);
    second.get(KanaTyperGame);
    second.assertAllUsed();
  } finally {
    first.dispose();
    second.dispose();
  }
});

test("registry disposal owns the game timer even without a mounted page", () => {
  // Arrange
  const runtime = createRuntimeFake();
  const services = createAppServices(createWindowFake(), runtime);
  const game = services.get(KanaTyperGame);
  game.updateSettings({ timeLimitMs: 1000 });
  game.reset();
  game.input("a");

  try {
    // Assert
    expect(runtime.pendingTimerCount).toBe(1);

    // Act
    services.dispose();
    const revision = game.__getRevision();
    runtime.advanceBy(2000);

    // Assert
    expect(runtime.pendingTimerCount).toBe(0);
    expect(game.__getRevision()).toBe(revision);
  } finally {
    services.dispose();
  }
});
