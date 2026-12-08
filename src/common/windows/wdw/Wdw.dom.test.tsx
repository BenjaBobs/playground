import { expect, spyOn, test } from "bun:test";
import { act } from "react";
import { runWithReactDom } from "@src/testing/runWithReactDom.testing";
import { Wdw } from "./Wdw";

// Arrange
test.each(["opening", "closing"] as const)(
  "unmounts during %s without leaking animation work",
  async (phase) => {
    for (let cycle = 0; cycle < 2; cycle++)
      await runWithReactDom(async (client) => {
        // Arrange
        client.render(<Wdw>content</Wdw>);
        client.render(<Wdw open>content</Wdw>);

        const animation = client.container
          .querySelector(".wdw")!
          .getAnimations()[0];
        if (phase === "closing") {
          act(() => animation.finish());
          client.render(<Wdw>content</Wdw>);
        }

        const playStateBeforeUnmount = animation.playState;
        const playbackRateBeforeUnmount = animation.playbackRate;

        // Act
        client.unmount();
        await Promise.resolve();

        // Assert
        expect(playStateBeforeUnmount).toBe("running");
        expect(playbackRateBeforeUnmount).toBe(phase === "opening" ? 1 : -1);
        expect(animation.playState).toBe("idle");
        expect(animation.onfinish).toBeNull();
        expect(client.container.childElementCount).toBe(0);
      });
  },
);

test("disposal does not suppress failures unrelated to cancellation", async () => {
  await runWithReactDom(async (client) => {
    // Arrange
    client.render(<Wdw>content</Wdw>);
    client.render(<Wdw open>content</Wdw>);

    const animation = client.container
      .querySelector(".wdw")!
      .getAnimations()[0];
    const observeRejection = spyOn(animation.finished, "catch");
    const failure = new Error("animation failure");

    try {
      // Act
      client.unmount();
      await Promise.resolve();

      // Assert
      expect(observeRejection).toHaveBeenCalledTimes(1);
      const rejectCompletion = observeRejection.mock.calls[0][0]!;

      // Act & Assert
      expect(() => rejectCompletion(failure)).toThrow(failure);
      expect(() => rejectCompletion(null)).toThrow();
    } finally {
      observeRejection.mockRestore();
    }
  });
});
