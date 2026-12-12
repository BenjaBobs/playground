import { expect, test } from "bun:test";
import { StrictMode, type ReactNode } from "react";
import { createAppServices } from "../../../app/createAppServices";
import { createRuntimeFake } from "../../../app/environment/RuntimeEnvironment.testing";
import { createWindowFake } from "../../../app/environment/WindowLike.testing";
import { ServiceProvider } from "../../../app/services/ServiceProvider";
import { RouterProvider } from "../../../navigation/system/active-route";
import { createRouter } from "../../../navigation/system/createRouter";
import { withTestClient } from "../../../testing/runWithReactDom.testing";
import type { TestScope } from "@src/testing/TestClient.testing";
import { KanaTyperGame } from "./KanaTyperGame";
import { KanaTyper } from "./KanaTyper";

const typingInput = { css: "#kana-typer-input" };

test(
  "cached route content and settings update only their own app and retain learning across visits",
  withTestClient(async (client) => {
    // Arrange: no Beyond/observer wrapper; both apps share the exact same route element.
    const firstRuntime = createRuntimeFake(() => 0);
    const secondRuntime = createRuntimeFake(() => 0);
    for (const [runtime, kana] of [
      [firstRuntime, "か"],
      [secondRuntime, "は"],
    ] as const)
      runtime.storedValues.set(
        "kanaTyper",
        JSON.stringify({
          saveInLocalStorage: true,
          enabledKanas: [kana],
          dakuten: false,
          handakuten: false,
          timeLimitMs: 1000,
        }),
      );

    const first = createAppServices(createWindowFake(), firstRuntime);
    const second = createAppServices(createWindowFake(), secondRuntime);
    const firstGame = first.get(KanaTyperGame);
    const secondGame = second.get(KanaTyperGame);
    const routes = createRouter({
      typer: { _render: () => <KanaTyper /> },
      away: { _render: () => <p>Away</p> },
    });
    const sharedRoute = <RouterProvider router={routes} path="/typer" />;
    const render = (firstPage: ReactNode = sharedRoute) =>
      client.render(
        <StrictMode>
          <div data-scope="first">
            <ServiceProvider services={first}>{firstPage}</ServiceProvider>
          </div>
          <div data-scope="second">
            <ServiceProvider services={second}>{sharedRoute}</ServiceProvider>
          </div>
        </StrictMode>,
      );

    try {
      // Act
      await render();
      const firstApp = client.within({ css: '[data-scope="first"]' });
      const secondApp = client.within({ css: '[data-scope="second"]' });
      const secondScope = secondApp.getElement();
      const secondMarkup = secondScope.innerHTML;
      await openSettings(firstApp);

      // Assert: opening/rendering settings never writes storage.
      expect(firstRuntime.storageOperations).toEqual([
        { kind: "read", key: "kanaTyper" },
      ]);
      expect(secondRuntime.storageOperations).toEqual([
        { kind: "read", key: "kanaTyper" },
      ]);

      // Act: exercise each existing numeric control through its React change event.
      await firstApp.within("Time in seconds").fill({ role: "textbox" }, "2");
      await firstApp
        .within("Hint delay in seconds")
        .fill({ role: "textbox" }, "0.3");
      await firstApp.within("Correct decrease").fill({ role: "textbox" }, "2");
      await firstApp.within("Wrong increase").fill({ role: "textbox" }, "7");

      // Assert
      expect(firstGame.settings.timeLimitMs).toBe(2000);
      expect(firstGame.settings.hintDelayMs).toBe(300);
      expect(firstGame.settings.kanaLikelyhoodCorrectDecrease).toBe(2);
      expect(firstGame.settings.kanaLikelyhoodWrongIncrease).toBe(7);
      expect(
        firstApp
          .getElement({ css: ".kanas-to-type" })
          .style.getPropertyValue("--hint-delay-ms"),
      ).toBe("300");
      expect(secondScope.innerHTML).toBe(secondMarkup);

      // Act
      await firstApp.fill(typingInput, "KA");
      await firstApp.keyboard(typingInput, "Enter");
      await firstApp.fill(typingInput, "wrong");
      await firstApp.fill(typingInput, "wrong ");
      await client.update(() => firstRuntime.advanceBy(100));
      const learnedWeight = firstGame.settings.kanaLikelyhood["か"];

      // Assert
      expect(learnedWeight).toBeGreaterThan(0);
      expect(firstApp.count({ css: ".cur .correct" })).toBe(1);
      expect(firstApp.count({ css: ".cur .incorrect" })).toBe(1);
      expect(firstApp.getText()).toContain("Time left: 1.90");
      expect(secondGame.state.currentInput).toBe("");
      expect(secondGame.state.currentIdx).toBe(0);
      expect(secondGame.settings.kanaLikelyhood).toEqual({});
      expect(secondScope.innerHTML).toBe(secondMarkup);
      expect(secondRuntime.storageOperations).toEqual([
        { kind: "read", key: "kanaTyper" },
      ]);

      // Act: navigating away cancels only this app's timer.
      await secondApp.fill(typingInput, "ha");
      await render(<RouterProvider router={routes} path="/away" />);

      // Assert
      expect(firstRuntime.pendingTimerCount).toBe(0);
      expect(secondRuntime.pendingTimerCount).toBe(1);

      // Act
      await render();

      // Assert
      expect(firstGame.state.currentIdx).toBe(0);
      expect(firstGame.state.allTypedKanas).toHaveLength(0);
      expect(firstGame.settings.kanaLikelyhood["か"]).toBe(learnedWeight);
      expect(firstGame.settings.hintDelayMs).toBe(300);
      expect(firstGame.settings.timeLimitMs).toBe(2000);
      expect(document.activeElement).toBe(firstApp.getElement(typingInput));
      expect(secondGame.state.currentInput).toBe("ha");

      // Act: selection, diacritics, learning reset and opt-out remain usable after remount.
      await openSettings(firstApp);
      await firstApp.click("Dakuten");
      await firstApp.click({ role: "checkbox", name: "Handakuten" });
      await firstApp.click({ role: "checkbox", name: "あ, い, う, え, お" });
      await firstApp.click({
        role: "button",
        name: "Reset kana kanaLikelyhood",
      });
      await firstApp.click({
        role: "checkbox",
        name: "Save settings in localStorage",
      });

      // Assert
      expect(firstGame.settings.dakuten).toBe(true);
      expect(firstGame.settings.handakuten).toBe(true);
      expect(firstGame.settings.enabledKanas).toContain("あ");
      expect(firstGame.settings.enabledKanas).toContain("か");
      expect(firstGame.settings.kanaLikelyhood).toEqual({});
      expect(firstRuntime.storedValues.has("kanaTyper")).toBe(false);
      expect(secondRuntime.storedValues.has("kanaTyper")).toBe(true);
      expect(secondGame.settings.dakuten).toBe(false);
      expect(secondGame.settings.enabledKanas).toEqual(["は"]);
    } finally {
      await client.unmount();
      first.dispose();
      second.dispose();
    }

    // Assert
    expect(firstRuntime.pendingTimerCount).toBe(0);
    expect(secondRuntime.pendingTimerCount).toBe(0);
  }),
);

test(
  "timer notifications render scores and move local focus to reset and back, including Strict Mode remounts",
  withTestClient(async (client) => {
    // Arrange
    const runtime = createRuntimeFake(() => 0);
    const services = createAppServices(createWindowFake(), runtime);
    const game = services.get(KanaTyperGame);
    game.updateSettings({ enabledKanas: ["あ"], timeLimitMs: 500 });
    const page = (
      <StrictMode>
        <ServiceProvider services={services}>
          <KanaTyper />
        </ServiceProvider>
      </StrictMode>
    );

    try {
      // Act
      await client.render(page);
      const input = client.getElement(typingInput);

      // Assert
      expect(document.activeElement).toBe(input);

      // Act
      await client.fill(typingInput, " A");
      await client.keyboard(typingInput, "Enter");
      await client.fill(typingInput, "wrong");
      await client.fill(typingInput, "wrong ");
      await client.update(() => runtime.advanceBy(100));

      // Assert
      expect(client.getText()).toContain("Time left: 0.40");

      // Act
      await client.update(() => runtime.advanceBy(400));
      const reset = { role: "button", name: "Reset" };
      const learnedWeight = game.settings.kanaLikelyhood["あ"];

      // Assert
      expect(input.hasAttribute("disabled")).toBe(true);
      expect(document.activeElement).toBe(client.getElement(reset));
      expect(client.getText()).toContain("Correct: 1");
      expect(client.getText()).toContain("Incorrect: 1");
      expect(client.getText()).toContain("Kana/minute: 240.00");
      expect(runtime.pendingTimerCount).toBe(0);
      expect(learnedWeight).toBeGreaterThan(0);

      // Act
      await client.click(reset);

      // Assert
      expect(input.hasAttribute("disabled")).toBe(false);
      expect(client.getValue(typingInput)).toBe("");
      expect(document.activeElement).toBe(input);
      expect(game.state.allTypedKanas).toHaveLength(0);
      expect(game.settings.kanaLikelyhood["あ"]).toBe(learnedWeight);

      // Act
      await client.fill(typingInput, "a");
      await client.render(null);
      const revision = game.__getRevision();
      await client.update(() => runtime.advanceBy(1000));

      // Assert
      expect(runtime.pendingTimerCount).toBe(0);
      expect(game.__getRevision()).toBe(revision);

      // Act
      await client.render(page);

      // Assert
      expect(game.state.finished).toBe(false);
      expect(game.state.currentInput).toBe("");
      expect(game.settings.timeLimitMs).toBe(500);
      expect(game.settings.kanaLikelyhood["あ"]).toBe(learnedWeight);
      expect(document.activeElement).toBe(client.getElement(typingInput));
    } finally {
      await client.unmount();
      services.dispose();
    }
  }),
);

async function openSettings(app: TestScope) {
  await app.click({ css: ".dropdown-trigger" });

  await app.update(async () => {
    await Promise.all(
      app
        .getElement({ css: ".wdw" })
        .getAnimations()
        .map((animation) => animation.finished),
    );
  });
}
