import { kanaTables } from "./kana-tables";

const allKanas: readonly string[] = Object.values(kanaTables).flatMap((table) =>
  Object.values(table).flat(),
);
const knownKanas = new Set(allKanas);

export type KanaTyperPreferences = {
  readonly saveInLocalStorage: boolean;
  readonly timeLimitMs: number;
  readonly enabledKanas: readonly string[];
  readonly dakuten: boolean;
  readonly handakuten: boolean;
  readonly kanaLikelyhood: Readonly<Record<string, number>>;
  readonly kanaLikelyhoodCorrectDecrease: number;
  readonly kanaLikelyhoodWrongIncrease: number;
  readonly hintDelayMs: number;
};

export function createKanaTyperPreferences(): KanaTyperPreferences {
  return {
    saveInLocalStorage: false,
    timeLimitMs: 0,
    enabledKanas: [...allKanas],
    dakuten: true,
    handakuten: true,
    kanaLikelyhood: {},
    kanaLikelyhoodCorrectDecrease: 1,
    kanaLikelyhoodWrongIncrease: 10,
    hintDelayMs: 4000,
  };
}

/** Unknown or invalid fields leave the existing value intact; old field spelling is intentional. */
export function readKanaTyperPreferences(
  value: unknown,
  defaults: KanaTyperPreferences,
): KanaTyperPreferences {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return defaults;

  const fields = value as Record<string, unknown>;
  const result = { ...defaults };
  for (const key of ["saveInLocalStorage", "dakuten", "handakuten"] as const)
    if (typeof fields[key] === "boolean") result[key] = fields[key];

  for (const key of [
    "timeLimitMs",
    "hintDelayMs",
    "kanaLikelyhoodCorrectDecrease",
    "kanaLikelyhoodWrongIncrease",
  ] as const) {
    const number = fields[key];
    if (
      isSupportedNumber(number) &&
      (!(key === "timeLimitMs" || key === "hintDelayMs") || number >= 0)
    )
      result[key] = number;
  }

  if (Array.isArray(fields.enabledKanas)) {
    const enabled = fields.enabledKanas.filter(
      (kana): kana is string =>
        typeof kana === "string" && knownKanas.has(kana),
    );
    result.enabledKanas = enabled.length ? enabled : [...allKanas];
  }

  const weights = fields.kanaLikelyhood;
  if (
    typeof weights === "object" &&
    weights !== null &&
    !Array.isArray(weights)
  )
    result.kanaLikelyhood = Object.fromEntries(
      Object.entries(weights).filter(
        ([kana, weight]) => knownKanas.has(kana) && isSupportedNumber(weight),
      ),
    );

  return result;
}

function isSupportedNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Math.abs(value) <= Number.MAX_SAFE_INTEGER
  );
}
