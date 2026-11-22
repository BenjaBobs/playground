import { expect, test } from "bun:test";
import { LinkUrl } from "./LinkUrl";

test("LinkUrl guards strings, not objects, without pretending to validate URLs", () => {
  // Arrange
  const text = "not URL validation";

  // Act
  const link = LinkUrl.create(text);

  // Assert
  expect(LinkUrl.is(link)).toBe(true);
  expect(LinkUrl.unwrap(link)).toBe(text);
  expect(LinkUrl.is("")).toBe(true);
  expect(LinkUrl.is({})).toBe(false);
  expect(LinkUrl.is(null)).toBe(false);
  expect(LinkUrl.is(1)).toBe(false);
  expect(LinkUrl.is(new String("/path"))).toBe(false);

  // Act & Assert
  expect(() => LinkUrl.create({} as string)).toThrow(/Invalid value/);
});
