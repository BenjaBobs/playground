import { describe, expect, test } from "bun:test";
import { KanaUtils } from "@src/japanese/utils/kana-utils";

describe("kana transliteration", () => {
  // Arrange
  test.each([
    ["あいうえお", "aiueo"],
    ["アイウエオ", "aiueo"],
    ["きゃしゃちゃ", "kyashacha"],
    ["キャシャチャ", "kyashacha"],
    ["っかッカ", "kkakka"],
    ["あ ア a! 123", "a a a! 123"],
  ])("converts %s to romaji", (input, expected) => {
    // Act
    const actual = KanaUtils.toRomaji(input);

    // Assert
    expect(actual).toBe(expected);
  });

  // Arrange
  test.each([
    ["aiueo", "あいうえお", "アイウエオ"],
    ["kyashacha", "きゃしゃちゃ", "キャシャチャ"],
    ["kka", "っか", "ッカ"],
  ])("converts %s to both kana scripts", (input, hiragana, katakana) => {
    // Act
    const hiraganaResult = KanaUtils.toHiragana(input);
    const katakanaResult = KanaUtils.toKatakana(input);
    const hiraganaFromKatakana = KanaUtils.toHiragana(katakana);
    const katakanaFromHiragana = KanaUtils.toKatakana(hiragana);

    // Assert
    expect(hiraganaResult).toBe(hiragana);
    expect(katakanaResult).toBe(katakana);
    expect(hiraganaFromKatakana).toBe(hiragana);
    expect(katakanaFromHiragana).toBe(katakana);
  });

  test("returns all scripts in romaji, hiragana, katakana order", () => {
    // Arrange
    const input = "あアa";

    // Act
    const actual = KanaUtils.toAll(input);

    // Assert
    expect(actual).toEqual(["aaa", "あああ", "アアア"]);
  });

  // Arrange
  test.each(["", "!? 123 🙂", "ABC"])(
    "preserves unmapped input %j",
    (input) => {
      // Act
      const romaji = KanaUtils.toRomaji(input);
      const hiragana = KanaUtils.toHiragana(input);
      const katakana = KanaUtils.toKatakana(input);

      // Assert
      expect(romaji).toBe(input);
      expect(hiragana).toBe(input);
      expect(katakana).toBe(input);
    },
  );

  test("can be imported without browser globals", () => {
    // Arrange
    const input = "かな";

    // Act
    const romaji = KanaUtils.toRomaji(input);

    // Assert
    expect(typeof window).toBe("undefined");
    expect(romaji).toBe("kana");
  });
});

describe("kana diacritics", () => {
  // Arrange
  test.each([
    ["か", "が"],
    ["カ", "ガ"],
    ["ka", "ga"],
    ["は", "ば"],
    ["ハ", "バ"],
    ["ha", "ba"],
    ["ひ", "び"],
    ["ヒ", "ビ"],
    ["hi", "bi"],
  ])("adds and removes dakuten for %s", (plain, voiced) => {
    // Act
    const added = KanaUtils.toDakuten(plain);
    const removed = KanaUtils.fromDakuten(voiced);

    // Assert
    expect(added).toBe(voiced);
    expect(removed).toBe(plain);
  });

  // Arrange
  test.each([
    ["は", "ぱ"],
    ["ハ", "パ"],
    ["ha", "pa"],
    ["ひ", "ぴ"],
    ["ヒ", "ピ"],
    ["hi", "pi"],
  ])("adds and removes handakuten for %s", (plain, voiced) => {
    // Act
    const added = KanaUtils.toHandakuten(plain);
    const removed = KanaUtils.fromHandakuten(voiced);

    // Assert
    expect(added).toBe(voiced);
    expect(removed).toBe(plain);
  });

  // Arrange
  test.each(["", "あアa!", "な", "ナ", "na"])(
    "preserves input without mapped diacritics %j",
    (input) => {
      // Act
      const addedDakuten = KanaUtils.toDakuten(input);
      const removedDakuten = KanaUtils.fromDakuten(input);
      const addedHandakuten = KanaUtils.toHandakuten(input);
      const removedHandakuten = KanaUtils.fromHandakuten(input);

      // Assert
      expect(addedDakuten).toBe(input);
      expect(removedDakuten).toBe(input);
      expect(addedHandakuten).toBe(input);
      expect(removedHandakuten).toBe(input);
    },
  );
});
