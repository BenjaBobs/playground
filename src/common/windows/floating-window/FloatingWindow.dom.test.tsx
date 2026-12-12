import { expect, spyOn, test } from "bun:test";
import { useState } from "react";
import { withTestClient } from "@src/testing/runWithReactDom.testing";
import { FloatingWindow } from "./FloatingWindow";

test(
  "initially open, reverses in place and releases content only after exit",
  withTestClient(async (client) => {
    // Arrange
    const events: string[] = [];
    const render = (open: boolean) =>
      client.render(
        <FloatingWindow
          open={open}
          onOpened={() => events.push("open")}
          onClosed={() => events.push("closed")}
        >
          <button>Item</button>
        </FloatingWindow>,
      );

    // Act
    await render(true);
    const item = client.getElement("Item");
    const surface = item.parentElement!;
    const animation = surface.getAnimations()[0];
    await render(false);

    // Assert
    expect(surface.inert).toBe(true);
    expect(animation.playbackRate).toBe(-1);

    // Act
    await render(true);
    await client.update(() => animation.finish());

    // Assert
    expect(client.getElement("Item")).toBe(item);
    expect(surface.inert).toBe(false);
    expect(events).toEqual(["open"]);

    // Act
    await render(false);
    await client.update(() => animation.finish());

    // Assert
    expect(client.exists("Item")).toBe(false);
    expect(events).toEqual(["open", "closed"]);
  }),
);

test(
  "a native modal close cancels animation, releases dismissal and permits reopening",
  withTestClient(async (client) => {
    // Arrange
    const events: string[] = [];
    function Example() {
      const [open, setOpen] = useState(true);

      return (
        <>
          <button onClick={() => setOpen(true)}>Show</button>
          <FloatingWindow
            modal
            open={open}
            aria-label="Settings"
            dismissOn={["escape"]}
            onDismiss={(reason) => {
              events.push(reason);
              setOpen(false);
            }}
            onClosed={() => events.push("closed")}
          >
            <button>Item</button>
          </FloatingWindow>
        </>
      );
    }

    await client.render(<Example />);
    const item = client.getElement("Item");
    const dialog = item.closest("dialog")!;
    const animation = item.parentElement!.getAnimations()[0];

    // Act
    await client.update(() => dialog.close());
    await client.keyboard("Show", "Escape");

    // Assert
    expect(animation.playState).toBe("idle");
    expect(dialog.childElementCount).toBe(0);
    expect(events).toEqual(["native-close", "closed"]);

    // Act
    await client.click("Show");

    // Assert
    expect(dialog.open).toBe(true);
    expect(client.exists("Item")).toBe(true);
  }),
);

test(
  "a controlled modal is presented again if the owner declines native closure",
  withTestClient(async (client) => {
    // Arrange
    await client.render(
      <FloatingWindow modal open animation={false} aria-label="Settings">
        <button>Item</button>
      </FloatingWindow>,
    );
    const dialog = client.getElement("Item").closest("dialog")!;

    // Act
    await client.update(() => dialog.close());

    // Assert
    expect(dialog.open).toBe(true);
  }),
);

test(
  "animation-free transitions mount and close immediately",
  withTestClient(async (client) => {
    // Arrange
    const render = (open: boolean) =>
      client.render(
        <FloatingWindow open={open} animation={false}>
          Instant
        </FloatingWindow>,
      );

    // Act
    await render(true);

    // Assert
    expect(client.exists("Instant")).toBe(true);

    // Act
    await render(false);

    // Assert
    expect(client.exists("Instant")).toBe(false);
  }),
);

// Arrange
test.each(["opening", "closing"] as const)(
  "unmounts during %s without leaking animation work",
  withTestClient(async (client, phase) => {
    // Arrange
    await client.render(<FloatingWindow open={false}>content</FloatingWindow>);
    await client.render(<FloatingWindow open>content</FloatingWindow>);

    const animation = client
      .getElement({ css: ".floating-window-surface" })
      .getAnimations()[0];
    if (phase === "closing") {
      await client.update(() => animation.finish());
      await client.render(
        <FloatingWindow open={false}>content</FloatingWindow>,
      );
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
    await client.render(<FloatingWindow open={false}>content</FloatingWindow>);
    await client.render(<FloatingWindow open>content</FloatingWindow>);

    const animation = client
      .getElement({ css: ".floating-window-surface" })
      .getAnimations()[0];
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
