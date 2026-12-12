import { expect, test } from "bun:test";
import { act, StrictMode } from "react";
import { RuntimeEnvironment } from "@src/app/environment/RuntimeEnvironment";
import { createRuntimeFake } from "@src/app/environment/RuntimeEnvironment.testing";
import { ServiceRegistry } from "@src/app/services/ServiceRegistry";
import { ServiceProvider } from "@src/app/services/ServiceProvider";
import { runWithReactDom } from "@src/testing/runWithReactDom.testing";
import { Anim, Animator } from "./Animator";

test("animation setup, clocks and cleanup are scoped across Strict Mode and remounts", async () => {
  // Arrange
  const firstRuntime = createRuntimeFake();
  const secondRuntime = createRuntimeFake();
  const first = new ServiceRegistry().register(
    RuntimeEnvironment,
    firstRuntime,
  );
  const second = new ServiceRegistry().register(
    RuntimeEnvironment,
    secondRuntime,
  );
  const animations: Animation[] = [];

  function setup(element: HTMLElement) {
    const animate =
      element.ownerDocument.defaultView!.HTMLElement.prototype.animate;
    element.animate = (keyframes, options) => {
      const animation = animate.call(element, keyframes, options);
      animations.push(animation);

      return animation;
    };

    return [{ target: [element], keyframes: [{ opacity: 0 }, { opacity: 1 }] }];
  }

  try {
    await runWithReactDom(async (client) => {
      async function render(shouldShowFirst: boolean) {
        await client.render(
          <StrictMode>
            {shouldShowFirst && (
              <ServiceProvider services={first}>
                <section data-scope="first">
                  <Animator duration={1}>
                    <Anim setup={setup}>First</Anim>
                  </Animator>
                </section>
              </ServiceProvider>
            )}
            <ServiceProvider services={second}>
              <section data-scope="second">
                <Animator duration={1}>
                  <Anim setup={setup}>Second</Anim>
                </Animator>
              </section>
            </ServiceProvider>
          </StrictMode>,
        );
      }

      // Act
      await render(true);
      const firstScope = client.container.querySelector(
        '[data-scope="first"]',
      )!;
      const secondScope = client.container.querySelector(
        '[data-scope="second"]',
      )!;

      // Assert: refs are ready without polling; Strict Mode re-creates owned animations.
      expect(animations).toHaveLength(4);
      expect(
        animations.filter((animation) => animation.playState === "paused"),
      ).toHaveLength(2);
      expect(firstRuntime.pendingTimerCount).toBe(0);
      expect(secondRuntime.pendingTimerCount).toBe(0);

      // Act
      act(() => firstScope.querySelector("button")!.click());
      act(() => secondScope.querySelector("button")!.click());
      act(() => firstRuntime.advanceBy(10));

      // Assert
      expect(firstRuntime.pendingTimerCount).toBe(1);
      expect(secondRuntime.pendingTimerCount).toBe(1);
      expect(firstScope.querySelector("input")!.value).toBe("0.01");
      expect(secondScope.querySelector("input")!.value).toBe("0");

      // Act
      act(() => firstScope.querySelector("button")!.click());
      act(() => firstRuntime.advanceBy(1000));

      // Assert
      expect(firstRuntime.pendingTimerCount).toBe(0);
      expect(firstScope.querySelector("input")!.value).toBe("0.01");
      expect(secondRuntime.pendingTimerCount).toBe(1);
      expect(
        firstScope.querySelector(".anim")!.getAnimations()[0].playState,
      ).toBe("paused");
      expect(
        secondScope.querySelector(".anim")!.getAnimations()[0].playState,
      ).toBe("running");

      // Act
      act(() => firstScope.querySelector("button")!.click());
      await render(false);
      act(() => secondRuntime.advanceBy(10));

      // Assert
      expect(firstRuntime.pendingTimerCount).toBe(0);
      expect(secondRuntime.pendingTimerCount).toBe(1);
      expect(secondScope.querySelector("input")!.value).toBe("0.01");

      // Act
      act(() => secondRuntime.advanceBy(990));

      // Assert
      expect(secondScope.querySelector("input")!.value).toBe("1");
      expect(secondRuntime.pendingTimerCount).toBe(0);
      expect(secondScope.querySelector("button")!.textContent).toBe("Play");

      // Act
      await render(true);
      const remountedScope = client.container.querySelector(
        '[data-scope="first"]',
      )!;

      // Assert
      expect(remountedScope.querySelector("input")!.value).toBe("0");

      // Act
      act(() => remountedScope.querySelector("button")!.click());
      await client.unmount();
      await Promise.resolve();

      // Assert
      expect(firstRuntime.pendingTimerCount).toBe(0);
      expect(secondRuntime.pendingTimerCount).toBe(0);
      expect(
        animations.every((animation) => animation.playState === "idle"),
      ).toBe(true);
    });
  } finally {
    first.dispose();
    second.dispose();
  }
});
