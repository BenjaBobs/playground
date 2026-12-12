import { expect, test } from "bun:test";
import { act, StrictMode, type ReactNode } from "react";
import { createAppServices } from "../../../app/createAppServices";
import { createRuntimeFake } from "../../../app/environment/RuntimeEnvironment.testing";
import { createWindowFake } from "../../../app/environment/WindowLike.testing";
import { ServiceProvider } from "../../../app/services/ServiceProvider";
import { RouterProvider } from "../../../navigation/system/active-route";
import { createRouter } from "../../../navigation/system/createRouter";
import { runWithReactDom } from "../../../testing/runWithReactDom.testing";
import { KanaTyperGame } from "./KanaTyperGame";
import { KanaTyper } from "./KanaTyper";

test("cached route content and settings update only their own app and retain learning across visits", async () => {
  // Arrange: no Beyond/observer wrapper; both apps share the exact same route element.
  await runWithReactDom(async (client) => {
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
      render();
      const firstScope = client.container.querySelector(
        '[data-scope="first"]',
      )!;
      const secondScope = client.container.querySelector(
        '[data-scope="second"]',
      )!;
      const secondMarkup = secondScope.innerHTML;
      await openSettings(firstScope);

      // Assert: opening/rendering settings never writes storage.
      expect(firstRuntime.storageOperations).toEqual([
        { kind: "read", key: "kanaTyper" },
      ]);
      expect(secondRuntime.storageOperations).toEqual([
        { kind: "read", key: "kanaTyper" },
      ]);

      // Act: exercise each existing numeric control through its React change event.
      changeNumber(firstScope, "Time in seconds", "2");
      changeNumber(firstScope, "Hint delay in seconds", "0.3");
      changeNumber(firstScope, "Correct decrease", "2");
      changeNumber(firstScope, "Wrong increase", "7");

      // Assert
      expect(firstGame.settings.timeLimitMs).toBe(2000);
      expect(firstGame.settings.hintDelayMs).toBe(300);
      expect(firstGame.settings.kanaLikelyhoodCorrectDecrease).toBe(2);
      expect(firstGame.settings.kanaLikelyhoodWrongIncrease).toBe(7);
      expect(
        firstScope
          .querySelector<HTMLElement>(".kanas-to-type")!
          .style.getPropertyValue("--hint-delay-ms"),
      ).toBe("300");
      expect(secondScope.innerHTML).toBe(secondMarkup);

      // Act
      typeInput(firstScope, "KA");
      pressEnter(firstScope);
      typeInput(firstScope, "wrong");
      typeInput(firstScope, "wrong ");
      act(() => firstRuntime.advanceBy(100));

      // Assert
      expect(firstGame.state.currentIdx).toBe(2);
      expect(firstGame.settings.kanaLikelyhood["か"]).toBe(5);
      expect(firstScope.querySelectorAll(".cur .correct")).toHaveLength(1);
      expect(firstScope.querySelectorAll(".cur .incorrect")).toHaveLength(1);
      expect(firstScope.textContent).toContain("Time left: 1.90");
      expect(secondGame.state.currentInput).toBe("");
      expect(secondGame.state.currentIdx).toBe(0);
      expect(secondGame.settings.kanaLikelyhood).toEqual({});
      expect(secondScope.innerHTML).toBe(secondMarkup);
      expect(secondRuntime.storageOperations).toEqual([
        { kind: "read", key: "kanaTyper" },
      ]);

      // Act: navigating away cancels only this app's timer.
      typeInput(secondScope, "ha");
      render(<RouterProvider router={routes} path="/away" />);

      // Assert
      expect(firstRuntime.pendingTimerCount).toBe(0);
      expect(secondRuntime.pendingTimerCount).toBe(1);

      // Act
      render();

      // Assert
      expect(firstGame.state.currentIdx).toBe(0);
      expect(firstGame.state.allTypedKanas).toHaveLength(0);
      expect(firstGame.settings.kanaLikelyhood["か"]).toBe(5);
      expect(firstGame.settings.hintDelayMs).toBe(300);
      expect(firstGame.settings.timeLimitMs).toBe(2000);
      expect(document.activeElement).toBe(
        firstScope.querySelector("#kana-typer-input"),
      );
      expect(secondGame.state.currentInput).toBe("ha");

      // Act: selection, diacritics, learning reset and opt-out remain usable after remount.
      await openSettings(firstScope);
      clickCheckbox(firstScope, "Dakuten");
      clickCheckbox(firstScope, "Handakuten");
      clickCheckbox(firstScope, "あ, い, う, え, お");
      click(
        [...firstScope.querySelectorAll("button")].find(
          (button) => button.textContent === "Reset kana kanaLikelyhood",
        )!,
      );
      clickCheckbox(firstScope, "Save settings in localStorage");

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
      client.unmount();
      first.dispose();
      second.dispose();
    }

    // Assert
    expect(firstRuntime.pendingTimerCount).toBe(0);
    expect(secondRuntime.pendingTimerCount).toBe(0);
  });
});

test("timer notifications render scores and move local focus to reset and back, including Strict Mode remounts", async () => {
  // Arrange
  await runWithReactDom((client) => {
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
      client.render(page);
      const input =
        client.container.querySelector<HTMLInputElement>("#kana-typer-input")!;

      // Assert
      expect(document.activeElement).toBe(input);

      // Act
      typeInput(client.container, " A");
      pressEnter(client.container);
      typeInput(client.container, "wrong");
      typeInput(client.container, "wrong ");
      act(() => runtime.advanceBy(100));

      // Assert
      expect(client.getText()).toContain("Time left: 0.40");

      // Act
      act(() => runtime.advanceBy(400));
      const reset = client.container.querySelector<HTMLButtonElement>(
        "#kana-typer-reset-button",
      )!;

      // Assert
      expect(input.disabled).toBe(true);
      expect(document.activeElement).toBe(reset);
      expect(client.getText()).toContain("Correct: 1");
      expect(client.getText()).toContain("Incorrect: 1");
      expect(client.getText()).toContain("Kana/minute: 240.00");
      expect(runtime.pendingTimerCount).toBe(0);

      // Act
      click(reset);

      // Assert
      expect(input.disabled).toBe(false);
      expect(input.value).toBe("");
      expect(document.activeElement).toBe(input);
      expect(game.state.allTypedKanas).toHaveLength(0);
      expect(game.settings.kanaLikelyhood["あ"]).toBe(9);

      // Act
      typeInput(client.container, "a");
      client.render(null);
      const revision = game.__getRevision();
      act(() => runtime.advanceBy(1000));

      // Assert
      expect(runtime.pendingTimerCount).toBe(0);
      expect(game.__getRevision()).toBe(revision);

      // Act
      client.render(page);

      // Assert
      expect(game.state.finished).toBe(false);
      expect(game.state.currentInput).toBe("");
      expect(game.settings.timeLimitMs).toBe(500);
      expect(game.settings.kanaLikelyhood["あ"]).toBe(9);
      expect(document.activeElement).toBe(
        client.container.querySelector("#kana-typer-input"),
      );
    } finally {
      client.unmount();
      services.dispose();
    }
  });
});

async function openSettings(scope: Element): Promise<void> {
  click(scope.querySelector(".dropdown-trigger")!);

  await act(async () => {
    await Promise.all(
      [...scope.querySelectorAll(".wdw")].flatMap((element) =>
        element.getAnimations().map((animation) => animation.finished),
      ),
    );
  });
}

function click(element: Element): void {
  expect(element).not.toBeNull();

  act(() => {
    element.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  });
}

function clickCheckbox(scope: Element, label: string): void {
  const checkbox = [...scope.querySelectorAll(".checkbox-container")].find(
    (element) => element.textContent?.replace(/^X/, "").trim() === label,
  );
  expect(checkbox).toBeDefined();

  click(checkbox!);
}

function changeNumber(scope: Element, label: string, value: string): void {
  const input = [...scope.querySelectorAll("input")].find(
    (element) => element.parentElement?.textContent?.trim() === label,
  );
  expect(input).toBeDefined();

  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )!.set!;
    setValue.call(input, value);
    input!.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}

function typeInput(scope: Element, value: string): void {
  const input = scope.querySelector<HTMLInputElement>("#kana-typer-input")!;

  act(() => {
    input.value = value;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}

function pressEnter(scope: Element): void {
  act(() => {
    scope
      .querySelector("#kana-typer-input")!
      .dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
  });
}
