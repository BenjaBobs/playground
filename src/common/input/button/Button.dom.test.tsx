import { expect, test } from "bun:test";
import { StrictMode } from "react";
import { withTestClient } from "@src/testing/runWithReactDom.testing";
import { Button } from "./Button";
import { resolveBehaviors } from "./behaviorHost";
import { tooltip, confirm, dropdown, shortcut } from "./behaviors";

const trigger = { role: "button", name: "Delete" };
const approve = { role: "button", name: "Confirm" };

// Arrange
test.each([
  { behaviors: [dropdown("a"), dropdown("b")], error: "action" },
  { behaviors: [confirm("a"), confirm("b")], error: "guard" },
  { behaviors: [tooltip("a"), tooltip("b")], error: "hint" },
  {
    behaviors: [shortcut("Ctrl+Delete"), shortcut("ctrl+delete")],
    error: "Duplicate shortcut",
  },
  { behaviors: [confirm("a")], error: "require" },
  { behaviors: [shortcut("Ctrl+Delete")], error: "require" },
])(
  "rejects invalid declarations before mounting: $error",
  ({ behaviors, error }) => {
    // Act & Assert
    expect(() => resolveBehaviors(behaviors)).toThrow(error);
  },
);

test("rejects a second activation path", () => {
  // Arrange
  const behaviors = [dropdown("Settings")];

  // Act & Assert
  expect(() => resolveBehaviors(behaviors, () => {})).toThrow("action");
});

test(
  "clicks and shortcuts share one guard even after declaration reordering",
  withTestClient(async (client) => {
    // Arrange
    let calls = 0;
    const remove = () => {
      calls++;
    };
    const behaviors = [
      shortcut("Ctrl+Delete"),
      tooltip("Permanent"),
      confirm("Delete?"),
    ];
    const render = () =>
      client.render(
        <StrictMode>
          <Button
            aria-describedby="existing"
            onActivate={remove}
            behaviors={behaviors}
          >
            Delete
          </Button>
        </StrictMode>,
      );
    await render();
    const button = client.getElement(trigger);
    const activateShortcut = () =>
      client.dispatch(
        trigger,
        new window.KeyboardEvent("keydown", {
          key: "Delete",
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );

    // Act
    await client.focus(trigger);
    const hint = client.getElement({ role: "tooltip" }).textContent;
    await activateShortcut();
    behaviors.reverse();
    await render();

    // Assert
    expect(button.getAttribute("aria-describedby")?.split(" ")).toHaveLength(2);
    expect(hint).toBe("Permanent");
    expect(document.activeElement?.textContent).toBe("Cancel");
    expect(calls).toBe(0);

    // Act
    await client.keyboard(approve, "Escape");

    // Assert
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(calls).toBe(0);

    // Act
    await client.click(trigger);
    await activateShortcut();
    await client.click(approve);

    // Assert
    expect(calls).toBe(1);
  }),
);

test(
  "cancelling confirmation restores focus without reopening a hint",
  withTestClient(async (client) => {
    // Arrange
    await client.render(
      <Button
        onActivate={() => {}}
        behaviors={[tooltip("Permanent"), confirm("Delete?")]}
      >
        Delete
      </Button>,
    );
    await client.focus(trigger);
    await client.click(trigger);
    const hint = client.getElement({ css: '[role="tooltip"]' });
    const exit = hint.firstElementChild?.getAnimations()[0];
    if (exit) await client.update(() => exit.finish());

    // Act
    await client.keyboard(approve, "Escape");

    // Assert
    expect(document.activeElement).toBe(client.getElement(trigger));
    expect(hint.childElementCount).toBe(0);
  }),
);

test(
  "the first keyboard focus after a shortcut shows the hint",
  withTestClient(async (client) => {
    // Arrange
    await client.render(
      <>
        <button>Other</button>
        <Button
          onActivate={() => {}}
          behaviors={[tooltip("Help"), shortcut("F4")]}
        >
          Run
        </Button>
      </>,
    );
    await client.focus("Other");
    await client.keyboard("Other", "F4");

    // Act
    await client.focus("Run");

    // Assert
    expect(client.getElement({ role: "tooltip" }).textContent).toBe("Help");
  }),
);

test(
  "pending approval cannot authorize a different action",
  withTestClient(async (client) => {
    // Arrange
    const calls: string[] = [];
    const render = (name: string) =>
      client.render(
        <Button
          behaviors={[confirm("Delete?")]}
          onActivate={() => {
            calls.push(name);
          }}
        >
          Delete
        </Button>,
      );
    await render("old");
    await client.click(trigger);

    // Act
    await render("new");
    await client.click(approve);

    // Assert
    expect(calls).toEqual([]);
    expect(client.getElement(trigger).getAttribute("aria-expanded")).toBe(
      "false",
    );
  }),
);

test(
  "fresh declarations preserve approval only for the same dropdown target",
  withTestClient(async (client) => {
    // Arrange
    const render = (key: string) =>
      client.render(
        <Button
          behaviors={[confirm("Show?"), dropdown(<div key={key}>Details</div>)]}
        >
          Show
        </Button>,
      );
    const show = { role: "button", name: "Show" };
    await render("first");
    await client.click(show);

    // Act
    await render("first");

    // Assert
    expect(client.getElement(show).getAttribute("aria-expanded")).toBe("true");

    // Act
    await render("second");
    await client.click(approve);

    // Assert
    expect(client.exists("Details")).toBe(false);
    expect(client.getElement(show).getAttribute("aria-expanded")).toBe("false");
  }),
);

test(
  "an approved dropdown cannot present another target, even during exit",
  withTestClient(async (client) => {
    // Arrange
    const render = (key: string) =>
      client.render(
        <Button
          behaviors={[
            confirm("Show?"),
            dropdown(<div key={key}>Record {key}</div>),
          ]}
        >
          Show
        </Button>,
      );
    const show = { role: "button", name: "Show" };
    await render("A");
    await client.click(show);
    await client.click(approve);

    // Act
    await render("A");

    // Assert
    expect(client.exists("Record A")).toBe(true);

    // Act
    await render("B");

    // Assert
    expect(client.getElement(show).getAttribute("aria-expanded")).toBe("false");
    expect(client.container.textContent).not.toContain("Record B");

    // Act
    await client.click(show);
    await client.click(approve);

    // Assert
    expect(client.exists("Record B")).toBe(true);
  }),
);

test(
  "both synchronous and asynchronous failures are reported and release activation",
  withTestClient(async (client) => {
    // Arrange
    const errors: unknown[] = [];
    const first = new Error("synchronous");
    const second = new Error("asynchronous");
    let attempts = 0;

    function remove() {
      if (++attempts === 1) throw first;
      if (attempts === 2) return Promise.reject(second);
    }

    await client.render(
      <Button
        onActivate={remove}
        onActivationError={(error) => errors.push(error)}
        behaviors={[shortcut("F4")]}
      >
        Delete
      </Button>,
    );

    // Act
    await client.click(trigger);
    await client.keyboard(trigger, "F4");
    await client.click(trigger);

    // Assert
    expect(errors).toEqual([first, second]);
    expect(attempts).toBe(3);
  }),
);

test(
  "a pending action suppresses new hint interactions until settlement",
  withTestClient(async (client) => {
    // Arrange
    const pending = Promise.withResolvers<void>();
    await client.render(
      <>
        <Button
          onActivate={() => pending.promise}
          behaviors={[tooltip("Wait")]}
        >
          Delete
        </Button>
        <button>Other</button>
      </>,
    );

    // Act
    await client.click(trigger);
    await client.focus(trigger);
    await client.focus("Other");
    await client.focus(trigger);

    // Assert
    expect(
      client.container.querySelector('[role="tooltip"]')?.textContent,
    ).toBe("");

    // Act
    await client.update(() => pending.resolve());
    await client.focus("Other");
    await client.focus(trigger);

    // Assert
    expect(client.getElement({ role: "tooltip" }).textContent).toBe("Wait");
  }),
);

test(
  "does not repeat a pending action and respects disabled state",
  withTestClient(async (client) => {
    // Arrange
    let calls = 0;
    const pending = Promise.withResolvers<void>();
    const remove = () => {
      calls++;
      return pending.promise;
    };
    const render = (disabled: boolean) =>
      client.render(
        <Button disabled={disabled} onActivate={remove}>
          Delete
        </Button>,
      );
    await render(false);

    // Act
    await client.click(trigger);
    await client.click(trigger);

    // Assert
    expect(calls).toBe(1);

    // Act
    pending.resolve();
    await render(true);
    await client.click(trigger);
    await render(false);
    await client.click(trigger);

    // Assert
    expect(calls).toBe(2);
  }),
);

test(
  "a shortcut can toggle a behavior-provided action and outside interaction dismisses it",
  withTestClient(async (client) => {
    // Arrange
    await client.render(
      <>
        <Button
          behaviors={[shortcut("F4"), dropdown(<input aria-label="Setting" />)]}
        >
          Settings
        </Button>
        <button>Other</button>
      </>,
    );
    const button = client.getElement({ role: "button", name: "Settings" });

    // Act
    await client.keyboard("Other", "F4");

    // Assert
    expect(client.exists({ role: "textbox", name: "Setting" })).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("true");

    // Act
    await client.dispatch(
      "Other",
      new window.Event("pointerdown", { bubbles: true }),
    );

    // Assert
    expect(button.getAttribute("aria-expanded")).toBe("false");
  }),
);
