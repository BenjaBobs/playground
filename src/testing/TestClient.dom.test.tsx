import { expect, test } from "bun:test";
import { useState } from "react";
import { createPortal } from "react-dom";
import { runWithReactDom, withTestClient } from "./runWithReactDom.testing";

test(
  "single queries and interactions reject ambiguous targets and scopes",
  withTestClient(async (client) => {
    // Arrange
    await client.render(
      <>
        <section data-testid="first">
          <button>Save</button>
        </section>
        <section>
          <button>Save</button>
        </section>
      </>,
    );
    const first = client.within({ testId: "first" });
    const ambiguous = client.within({ css: "section" });

    // Act & Assert
    expect(client.count("Save")).toBe(2);
    expect(() => client.exists(/Save/)).toThrow(/2 matches.*Save/);
    await expect(client.click({ role: "button" })).rejects.toThrow(
      /2 matches.*button/,
    );
    expect(() => ambiguous.count("Save")).toThrow(/2 matches.*section/);
    expect(first.exists({ text: "Save" })).toBe(true);
    expect(first.exists("button")).toBe(false);

    // Act
    await client.render(null);

    // Assert
    expect(first.exists("Save")).toBe(false);
    expect(first.count("Save")).toBe(0);
    expect(() => first.getElement("Save")).toThrow(/first.*Save/);
  }),
);

test("queries include portals but never a previous window", async () => {
  // Arrange
  await runWithReactDom(async (client) => {
    await client.render(
      createPortal(
        <label>
          Search
          <input placeholder="Find" />
        </label>,
        document.body,
      ),
    );

    // Act
    await client.fill({ label: "Search" }, "query");

    // Assert
    expect(client.getValue({ placeholder: "Find" })).toBe("query");
    expect(client.container.childElementCount).toBe(0);
  });

  // Act
  await runWithReactDom((client) => {
    // Assert
    expect(client.exists({ role: "textbox" })).toBe(false);
  });
});

test(
  "waits flush delayed React changes and re-resolve scopes",
  withTestClient(async (client) => {
    // Arrange
    function Probe() {
      const [visible, setVisible] = useState(false);

      return (
        <>
          <button onClick={() => setTimeout(() => setVisible(!visible), 5)}>
            Toggle
          </button>
          {visible && (
            <section>
              <p>Ready</p>
            </section>
          )}
        </>
      );
    }

    await client.render(<Probe />);
    const panel = client.within({ css: "section" });

    // Act
    await client.click("Toggle");
    await panel.waitFor("Ready");

    // Assert
    expect(panel.getText()).toBe("Ready");

    // Act
    await client.click("Toggle");
    await panel.waitForAbsent("Ready");

    // Assert
    expect(panel.exists("Ready")).toBe(false);

    // Act & Assert
    await expect(panel.waitFor("Ready", 0)).rejects.toThrow(
      /Timed out.*section.*Ready/,
    );
  }),
);
