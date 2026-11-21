import { describe, expect, test } from "bun:test";
import { KanaUtils } from "@src/japanese/utils/kana-utils";

describe("kana transliteration", () => {
  test.each([
    ["あいうえお", "aiueo"],
    ["アイウエオ", "aiueo"],
    ["きゃしゃちゃ", "kyashacha"],
    ["キャシャチャ", "kyashacha"],
    ["っかッカ", "kkakka"],
    ["あ ア a! 123", "a a a! 123"],
  ])("converts %s to romaji", (input, expected) => {
    expect(KanaUtils.toRomaji(input)).toBe(expected);
  });

  test.each([
    ["aiueo", "あいうえお", "アイウエオ"],
    ["kyashacha", "きゃしゃちゃ", "キャシャチャ"],
    ["kka", "っか", "ッカ"],
  ])("converts %s to both kana scripts", (input, hiragana, katakana) => {
    expect(KanaUtils.toHiragana(input)).toBe(hiragana);
    expect(KanaUtils.toKatakana(input)).toBe(katakana);
    expect(KanaUtils.toHiragana(katakana)).toBe(hiragana);
    expect(KanaUtils.toKatakana(hiragana)).toBe(katakana);
  });

  test("returns all scripts in romaji, hiragana, katakana order", () => {
    expect(KanaUtils.toAll("あアa")).toEqual(["aaa", "あああ", "アアア"]);
  });

  test.each(["", "!? 123 🙂", "ABC"])(
    "preserves unmapped input %j",
    (input) => {
      expect(KanaUtils.toRomaji(input)).toBe(input);
      expect(KanaUtils.toHiragana(input)).toBe(input);
      expect(KanaUtils.toKatakana(input)).toBe(input);
    },
  );

  test("can be imported without browser globals", () => {
    expect(typeof window).toBe("undefined");
    expect(KanaUtils.toRomaji("かな")).toBe("kana");
  });
});

describe("kana diacritics", () => {
  test.each([
    ["か", "が"],
    ["カ", "ガ"],
    ["ka", "ga"],
    ["ひ", "び"],
    ["ヒ", "ビ"],
    ["hi", "bi"],
  ])("adds and removes dakuten for %s", (plain, voiced) => {
    expect(KanaUtils.toDakuten(plain)).toBe(voiced);
    expect(KanaUtils.fromDakuten(voiced)).toBe(plain);
  });

  test.each([
    ["は", "ぱ"],
    ["ハ", "パ"],
    ["ha", "pa"],
    ["ひ", "ぴ"],
    ["ヒ", "ピ"],
    ["hi", "pi"],
  ])("adds and removes handakuten for %s", (plain, voiced) => {
    expect(KanaUtils.toHandakuten(plain)).toBe(voiced);
    expect(KanaUtils.fromHandakuten(voiced)).toBe(plain);
  });

  test.each(["", "あアa!"])(
    "preserves input without mapped diacritics %j",
    (input) => {
      expect(KanaUtils.toDakuten(input)).toBe(input);
      expect(KanaUtils.fromDakuten(input)).toBe(input);
      expect(KanaUtils.toHandakuten(input)).toBe(input);
      expect(KanaUtils.fromHandakuten(input)).toBe(input);
    },
  );
});
