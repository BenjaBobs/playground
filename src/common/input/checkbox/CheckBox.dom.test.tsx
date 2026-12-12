import { expect, test } from "bun:test";
import { withTestClient } from "@src/testing/runWithReactDom.testing";
import { CheckBox } from "./CheckBox";

test(
  "the label and checkbox request one change each and the parent controls the checked state",
  withTestClient(async (client) => {
    // Arrange
    const changes: boolean[] = [];
    const recordChange = (checked: boolean) => changes.push(checked);

    await client.render(
      <CheckBox checked={false} onChange={recordChange}>
        Hiragana
      </CheckBox>,
    );
    const checkbox = { role: "checkbox", name: "Hiragana" };

    // Act
    await client.click("Hiragana");

    // Assert
    expect(changes).toEqual([true]);
    expect(client.isChecked(checkbox)).toBe(false);

    // Act
    await client.render(
      <CheckBox checked onChange={recordChange}>
        Hiragana
      </CheckBox>,
    );
    await client.click(checkbox);

    // Assert
    expect(changes).toEqual([true, false]);
    expect(client.isChecked(checkbox)).toBe(true);
  }),
);
