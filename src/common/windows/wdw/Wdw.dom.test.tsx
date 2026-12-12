import { expect, spyOn, test } from "bun:test";
import { withTestClient } from "@src/testing/runWithReactDom.testing";
import { Wdw } from "./Wdw";

// Arrange
test.each(["opening", "closing"] as const)(
  "unmounts during %s without leaking animation work",
  withTestClient(async (client, phase) => {
    // Arrange
    await client.render(<Wdw>content</Wdw>);
    await client.render(<Wdw open>content</Wdw>);

    const animation = client.getElement({ css: ".wdw" }).getAnimations()[0];
    if (phase === "closing") {
      await client.update(() => animation.finish());
      await client.render(<Wdw>content</Wdw>);
    }

    const playStateBeforeUnmount = animation.playState;
    const playbackRateBeforeUnmount = animation.playbackRate;

    // Act
    await client.unmount();
    await Promise.resolve();

    // Assert
    expect(playStateBeforeUnmount).toBe("running");
    expect(playbackRateBeforeUnmount).toBe(phase === "opening" ? 1 : -1);
    expect(animation.playState).toBe("idle");
    expect(animation.onfinish).toBeNull();
    expect(client.container.childElementCount).toBe(0);
  }),
);

test(
  "disposal does not suppress failures unrelated to cancellation",
  withTestClient(async (client) => {
    // Arrange
    await client.render(<Wdw>content</Wdw>);
    await client.render(<Wdw open>content</Wdw>);

    const animation = client.getElement({ css: ".wdw" }).getAnimations()[0];
    const observeRejection = spyOn(animation.finished, "catch");
    const failure = new Error("animation failure");

    try {
      // Act
      await client.unmount();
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
  }),
);
