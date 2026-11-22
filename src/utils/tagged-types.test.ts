import { expect, test } from "bun:test";
import { createTaggedType } from "./tagged-types";

test("tagged values validate the explicit base predicate before an optional refinement", () => {
  // Arrange
  const PositiveNumber = createTaggedType<number, "positive">(
    "positive",
    (value): value is number => typeof value === "number",
    (value) => value > 0,
  );

  // Act
  const positive = PositiveNumber.create(2);

  // Assert
  expect(PositiveNumber.unwrap(positive)).toBe(2);
  expect(PositiveNumber.is("2")).toBe(false);
  expect(PositiveNumber.is(-1)).toBe(false);

  // Act & Assert
  expect(() => PositiveNumber.create(-1)).toThrow(/Invalid value/);
});
