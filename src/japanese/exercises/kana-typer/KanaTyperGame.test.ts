import { expect, test } from "bun:test";
import { createRuntimeFake } from "../../../app/environment/RuntimeEnvironment.testing";
import { KanaTyperGame } from "./KanaTyperGame";

test("preserves the weighted pool's draw boundaries and hint splitting", () => {
  // Arrange: the legacy pool is あかかか; every second draw selects a diacritic.
  const draws = [0, 0, 0.249, 0, 0.25, 0, 0.75, 0.5, 0.999, 0.999];
  let drawIndex = 0;
  const game = new KanaTyperGame(
    createRuntimeFake(() => draws[drawIndex++ % draws.length]!),
  );
  game.updateSettings({
    enabledKanas: ["あ", "か"],
    kanaLikelyhood: { あ: 0, か: 3 },
  });

  try {
    // Act
    game.reset();

    // Assert
    expect(game.state.kanas.map((entry) => entry.kana)).toEqual([
      "あ",
      "あ",
      "か",
      "が",
      "か",
      "あ",
      "あ",
      "か",
      "が",
      "か",
    ]);
    expect(game.state.kanas[0]?.hints).toEqual(["a"]);
    expect(game.state.kanas[2]?.hints).toEqual(["k", "a"]);
    expect(game.state.kanas[3]?.expected).toBe("ga");
  } finally {
    game.stop();
  }
});

test.each([
  { kana: "か", dakuten: true, handakuten: false, expected: "が", base: "か" },
  { kana: "は", dakuten: true, handakuten: false, expected: "ば", base: "は" },
  { kana: "は", dakuten: false, handakuten: true, expected: "ぱ", base: "は" },
  { kana: "カ", dakuten: true, handakuten: false, expected: "ガ", base: "カ" },
  { kana: "ハ", dakuten: true, handakuten: false, expected: "バ", base: "ハ" },
  { kana: "ハ", dakuten: false, handakuten: true, expected: "パ", base: "ハ" },
  { kana: "な", dakuten: true, handakuten: false, expected: "な", base: "な" },
  { kana: "ナ", dakuten: true, handakuten: false, expected: "ナ", base: "ナ" },
  { kana: "か", dakuten: false, handakuten: false, expected: "か", base: "か" },
])("draws enabled variants and learns their base kana: $expected", (entry) => {
  // Arrange
  const game = new KanaTyperGame(createRuntimeFake(() => 0.99));
  game.updateSettings({
    enabledKanas: [entry.kana],
    dakuten: entry.dakuten,
    handakuten: entry.handakuten,
  });

  try {
    // Act
    game.reset();
    game.input(game.state.kanas[0]!.expected);
    game.submit();

    // Assert
    expect(game.state.allTypedKanas[0]?.kana).toBe(entry.expected);
    expect(game.state.allTypedKanas[0]?.correct).toBe(true);
    expect(game.settings.kanaLikelyhood).toEqual({ [entry.base]: -1 });
  } finally {
    game.stop();
  }
});

test("publishes complete input/submission operations and advances ten-kana rows", () => {
  // Arrange
  const game = new KanaTyperGame(createRuntimeFake(() => 0));
  game.updateSettings({
    enabledKanas: ["か"],
    dakuten: false,
    handakuten: false,
    kanaLikelyhoodCorrectDecrease: 2,
    kanaLikelyhoodWrongIncrease: 7,
  });
  game.reset();
  const publications: {
    input: string;
    index: number;
    weight: number | undefined;
  }[] = [];
  const unsubscribe = game.subscribe(() =>
    publications.push({
      input: game.state.currentInput,
      index: game.state.currentIdx,
      weight: game.settings.kanaLikelyhood["か"],
    }),
  );

  try {
    // Act
    game.input(" KA");
    game.submit();
    game.input("wrong");
    game.input("wrong ");

    // Assert
    expect(publications).toEqual([
      { input: " KA", index: 0, weight: undefined },
      { input: "", index: 1, weight: -2 },
      { input: "wrong", index: 1, weight: -2 },
      { input: "", index: 2, weight: 5 },
    ]);
    expect(
      game.state.allTypedKanas.map((entry) => [entry.typed, entry.correct]),
    ).toEqual([
      ["ka", true],
      ["wrong", false],
    ]);

    // Act
    for (let index = 2; index < 10; index++) {
      game.input("ka");
      game.submit();
    }

    // Assert
    expect(game.state.kanasPrev.map((entry) => entry.idx)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(game.state.kanas[0]?.idx).toBe(10);
    expect(game.state.kanasNext[0]?.idx).toBe(20);
    expect(game.state.allTypedKanas).toHaveLength(10);
    expect(game.settings.kanaLikelyhood["か"]).toBe(-11);

    // Act
    game.reset();

    // Assert
    expect(game.state.allTypedKanas).toHaveLength(0);
    expect(game.state.currentIdx).toBe(0);
    expect(game.settings.kanaLikelyhood["か"]).toBe(-11);
  } finally {
    unsubscribe();
    game.stop();
  }
});

test("starts one timer on input, expires, and supports reset and repeated stop", () => {
  // Arrange
  const runtime = createRuntimeFake();
  const game = new KanaTyperGame(runtime);
  game.updateSettings({ timeLimitMs: 250 });
  game.reset();

  try {
    // Act: submitting without typing retains the legacy untimed Enter behavior.
    game.submit();

    // Assert
    expect(runtime.pendingTimerCount).toBe(0);

    // Act
    game.input("a");
    runtime.advanceBy(100);
    game.input("ab");

    // Assert
    expect(runtime.pendingTimerCount).toBe(1);
    expect(game.state.timer?.timeLeftMs).toBe(150);

    // Act
    runtime.advanceBy(200);
    const finishedRevision = game.__getRevision();
    game.input("ignored");
    game.submit();

    // Assert
    expect(game.state.finished).toBe(true);
    expect(game.state.timer).toBeUndefined();
    expect(runtime.pendingTimerCount).toBe(0);
    expect(game.__getRevision()).toBe(finishedRevision);

    // Act
    game.reset();
    game.input("a");
    game.reset();

    // Assert
    expect(runtime.pendingTimerCount).toBe(0);
    expect(game.state.finished).toBe(false);

    // Act
    game.input("a");
    game.stop();
    const stoppedRevision = game.__getRevision();
    game.stop();
    runtime.advanceBy(1000);

    // Assert
    expect(runtime.pendingTimerCount).toBe(0);
    expect(game.__getRevision()).toBe(stoppedRevision);

    // Act
    game.reset();
    game.input("a");
    runtime.advanceBy(100);

    // Assert
    expect(runtime.pendingTimerCount).toBe(1);
    expect(game.state.timer?.timeLeftMs).toBe(150);
  } finally {
    game.stop();
  }
});

test("resets a running round for kana/diacritic changes, but not ordinary preferences", () => {
  // Arrange
  const runtime = createRuntimeFake();
  const game = new KanaTyperGame(runtime);
  game.updateSettings({ enabledKanas: ["か"], timeLimitMs: 1000 });
  game.reset();
  game.input("a");

  try {
    // Act
    game.updateSettings({ hintDelayMs: 200 });
    const revision = game.__getRevision();
    game.updateSettings({ hintDelayMs: 200 });

    // Assert
    expect(game.state.currentInput).toBe("a");
    expect(runtime.pendingTimerCount).toBe(1);
    expect(game.__getRevision()).toBe(revision);

    // Act
    game.updateSettings({ dakuten: false });

    // Assert
    expect(game.state.currentInput).toBe("");
    expect(runtime.pendingTimerCount).toBe(0);

    // Act: deselecting the final row restores all kana, as in the original reset.
    game.setKanaRow(["か"], false);

    // Assert
    expect(game.settings.enabledKanas).toContain("あ");
    expect(game.settings.enabledKanas).toContain("ン");
    expect(game.state.kanas).toHaveLength(10);
  } finally {
    game.stop();
  }
});

test("loads legacy settings once, preserves normalization, and saves only deliberate changes", () => {
  // Arrange
  const runtime = createRuntimeFake(() => 0);
  const saved = {
    saveInLocalStorage: true,
    timeLimitMs: 5000,
    hintDelayMs: 700,
    enabledKanas: ["か", "は"],
    dakuten: false,
    handakuten: false,
    kanaLikelyhood: { か: -2, は: 5, な: 12 },
    kanaLikelyhoodCorrectDecrease: 2,
    kanaLikelyhoodWrongIncrease: 7,
  };
  const savedJson = JSON.stringify(saved);
  runtime.storedValues.set("kanaTyper", savedJson);
  const game = new KanaTyperGame(runtime);

  try {
    // Assert
    expect(runtime.storageOperations).toEqual([]);

    // Act
    game.initialize();
    game.initialize();
    game.reset();
    game.reset();

    // Assert
    expect(game.settings).toEqual({
      ...saved,
      kanaLikelyhood: { か: 0, は: 7, な: 14 },
    });
    expect(runtime.storedValues.get("kanaTyper")).toBe(savedJson);
    expect(runtime.storageOperations).toEqual([
      { kind: "read", key: "kanaTyper" },
    ]);

    // Act
    game.updateSettings({ hintDelayMs: 900 });
    game.input("ka");
    game.submit();

    // Assert
    expect(JSON.parse(runtime.storedValues.get("kanaTyper")!)).toEqual({
      ...saved,
      hintDelayMs: 900,
      kanaLikelyhood: { か: -2, は: 7, な: 14 },
    });
    expect(
      runtime.storageOperations.filter((entry) => entry.kind === "write"),
    ).toHaveLength(2);

    // Act
    game.resetWeights();
    game.updateSettings({ saveInLocalStorage: false });

    // Assert
    expect(game.settings.kanaLikelyhood).toEqual({});
    expect(runtime.storedValues.has("kanaTyper")).toBe(false);
  } finally {
    game.stop();
  }
});

test.each(["{broken", "null", "[]", "false"])(
  "recovers from invalid stored JSON: %s",
  (saved) => {
    // Arrange
    const runtime = createRuntimeFake();
    runtime.storedValues.set("kanaTyper", saved);
    const game = new KanaTyperGame(runtime);

    try {
      // Act
      game.initialize();
      game.reset();

      // Assert
      expect(game.settings.saveInLocalStorage).toBe(false);
      expect(game.settings.hintDelayMs).toBe(4000);
      expect(game.state.kanas).toHaveLength(10);
      expect(runtime.storedValues.get("kanaTyper")).toBe(saved);
    } finally {
      game.stop();
    }
  },
);

test("validates fields over defaults and rejects unusable selections and weights", () => {
  // Arrange
  const runtime = createRuntimeFake();
  runtime.storedValues.set(
    "kanaTyper",
    `{
    "saveInLocalStorage": "yes", "dakuten": false, "handakuten": null,
    "timeLimitMs": 1e400, "hintDelayMs": -1, "enabledKanas": [7, "unknown"],
    "kanaLikelyhoodCorrectDecrease": "bad", "kanaLikelyhoodWrongIncrease": 3,
    "kanaLikelyhood": {"か": -2, "は": 5, "invalid": 9, "あ": "bad", "い": 1e400}
  }`,
  );
  const game = new KanaTyperGame(runtime);

  try {
    // Act
    game.initialize();
    game.reset();

    // Assert
    expect(game.settings.saveInLocalStorage).toBe(false);
    expect(game.settings.dakuten).toBe(false);
    expect(game.settings.handakuten).toBe(true);
    expect(game.settings.timeLimitMs).toBe(0);
    expect(game.settings.hintDelayMs).toBe(4000);
    expect(game.settings.kanaLikelyhoodCorrectDecrease).toBe(1);
    expect(game.settings.kanaLikelyhoodWrongIncrease).toBe(3);
    expect(game.settings.kanaLikelyhood).toEqual({ か: 0, は: 7 });
    expect(game.settings.enabledKanas).toContain("あ");
    expect(game.state.kanas).toHaveLength(10);
  } finally {
    game.stop();
  }
});

test("continues in memory when reading, writing and removing storage fail", () => {
  // Arrange
  const runtime = createRuntimeFake(() => 0);
  const failStorage = () => {
    throw new Error("storage unavailable");
  };
  runtime.storage.getItem = failStorage;
  runtime.storage.setItem = failStorage;
  runtime.storage.removeItem = failStorage;
  const game = new KanaTyperGame(runtime);

  try {
    // Act
    game.initialize();
    game.updateSettings({ enabledKanas: ["あ"], saveInLocalStorage: true });
    game.reset();
    game.input("a");
    game.submit();
    game.updateSettings({ saveInLocalStorage: false });

    // Assert
    expect(game.state.allTypedKanas[0]?.correct).toBe(true);
    expect(game.settings.kanaLikelyhood["あ"]).toBe(-1);
    expect(game.settings.saveInLocalStorage).toBe(false);
  } finally {
    game.stop();
  }
});

test("handles fractional empty pools and large finite weights without allocating a repeated pool", () => {
  // Arrange
  const game = new KanaTyperGame(createRuntimeFake(() => 0.75));

  try {
    // Act: fractional counts may truncate to zero in the legacy repeat-based pool.
    game.updateSettings({
      enabledKanas: ["あ", "い"],
      kanaLikelyhood: { あ: 0.1, い: 0.2 },
    });
    game.reset();

    // Assert
    expect(game.state.kanas.every((entry) => entry.kana === "い")).toBe(true);

    // Act
    game.updateSettings({ kanaLikelyhood: { あ: Number.MAX_SAFE_INTEGER } });
    game.reset();

    // Assert
    expect(game.state.kanas.every((entry) => entry.kana === "あ")).toBe(true);
  } finally {
    game.stop();
  }
});
