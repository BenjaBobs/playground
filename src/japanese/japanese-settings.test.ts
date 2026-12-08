import { expect, test } from "bun:test";
import { JapaneseSettings } from "./japanese-settings";

// Arrange: every preference has the same default and publication contract.
test.each([
  "japanese",
  "hiragana",
  "katakana",
  "romaji",
  "keigo",
  "casual",
] as const)("%s defaults to true and publishes only actual changes", (name) => {
  const settings = new JapaneseSettings();
  const publishedValues: boolean[] = [];
  const stop = settings.subscribe(() => publishedValues.push(settings[name]));

  try {
    // Assert
    expect(settings[name]).toBe(true);
    expect(publishedValues).toEqual([]);

    // Act
    settings[name] = true;
    settings[name] = false;
    settings[name] = false;

    // Assert
    expect(settings[name]).toBe(false);
    expect(publishedValues).toEqual([false]);

    // Act
    settings[name] = true;
    settings[name] = true;

    // Assert
    expect(publishedValues).toEqual([false, true]);
  } finally {
    stop();
  }
});
