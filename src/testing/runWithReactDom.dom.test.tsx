import { expect, test } from "bun:test";
import { useEffect } from "react";
import { runWithReactDom } from "./runWithReactDom.testing";

test("restores globals and unmounts after an async test body rejects", async () => {
  // Arrange
  const keys = ["window", "document", "IS_REACT_ACT_ENVIRONMENT"];
  const previousGlobalDescriptors = keys.map((key) =>
    Object.getOwnPropertyDescriptor(globalThis, key),
  );
  const failure = new Error("test failure");

  let cleanupCount = 0;

  function Probe() {
    useEffect(
      () => () => {
        cleanupCount++;
      },
      [],
    );

    return <span>mounted</span>;
  }

  // Act & Assert
  await expect(
    runWithReactDom(async (client) => {
      await client.render(<Probe />);
      await Promise.resolve();
      expect(client.getText()).toBe("mounted");
      expect(cleanupCount).toBe(0);
      throw failure;
    }),
  ).rejects.toThrow(failure);

  // Assert
  expect(cleanupCount).toBe(1);
  expect(
    keys.map((key) => Object.getOwnPropertyDescriptor(globalThis, key)),
  ).toEqual(previousGlobalDescriptors);
});
