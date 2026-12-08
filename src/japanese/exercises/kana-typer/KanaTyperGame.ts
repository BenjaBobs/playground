import type { RuntimeEnvironment } from "../../../app/environment/RuntimeEnvironment";
import { NotifyingClass } from "../../../utils/NotifyingClass";
import { KanaUtils } from "../../utils/kana-utils";
import {
  createKanaTyperPreferences,
  readKanaTyperPreferences,
  type KanaTyperPreferences,
} from "./kana-typer-settings";

const STORAGE_KEY = "kanaTyper";
const ROW_LENGTH = 10;

export type TypedKana = {
  readonly idx: number;
  readonly kana: string;
  readonly expected: string;
  readonly typed?: string;
  readonly correct?: boolean;
  readonly hints: readonly string[];
};

export type KanaTyperRound = {
  readonly currentIdx: number;
  readonly currentInput: string;
  readonly kanasPrev: readonly TypedKana[];
  readonly kanas: readonly TypedKana[];
  readonly kanasNext: readonly TypedKana[];
  readonly allTypedKanas: readonly TypedKana[];
  readonly timer?: {
    readonly startedAtMs: number;
    readonly timeLeftMs: number;
  };
  readonly finished: boolean;
};

export class KanaTyperGame extends NotifyingClass {
  private preferences = createKanaTyperPreferences();
  private round = createEmptyRound();
  private cancelTimer: (() => void) | undefined;
  private hasInitialized = false;

  constructor(private readonly environment: RuntimeEnvironment) {
    super();
  }

  public get settings(): KanaTyperPreferences {
    return this.preferences;
  }

  public get state(): KanaTyperRound {
    return this.round;
  }

  /** Called explicitly by application initialization, not by rendering or module evaluation. */
  public initialize(): void {
    if (this.hasInitialized) return;

    this.hasInitialized = true;
    try {
      const saved = this.environment.storage.getItem(STORAGE_KEY);
      if (!saved) return;

      this.preferences = readKanaTyperPreferences(
        JSON.parse(saved),
        this.preferences,
      );
      const weights = Object.entries(this.preferences.kanaLikelyhood);
      const minimum = weights.reduce(
        (result, [, weight]) => Math.min(result, weight),
        weights[0]?.[1] ?? 0,
      );
      this.preferences = {
        ...this.preferences,
        kanaLikelyhood: Object.fromEntries(
          weights.map(([kana, weight]) => [kana, weight - minimum]),
        ),
      };
    } catch {
      // Unavailable storage or malformed JSON must not prevent an in-memory exercise.
    }
  }

  /** Cancels ticking without discarding preferences or learning; safe to call again. */
  public stop(): void {
    this.cancelScheduledTimer();
    if (!this.round.timer) return;

    this.round = { ...this.round, timer: undefined };

    this.notifyChange();
  }

  public reset(): void {
    this.resetRound();

    this.notifyChange();
  }

  public input(value: string): void {
    if (this.round.finished) return;

    if (!this.round.timer && this.preferences.timeLimitMs) {
      this.round = {
        ...this.round,
        timer: {
          startedAtMs: this.environment.nowMs(),
          timeLeftMs: this.preferences.timeLimitMs,
        },
      };
      this.cancelTimer = this.environment.repeat(() => this.tick(), 100);
    }

    // Space submits the preceding input, matching the existing typing interaction.
    if (value.endsWith(" ")) this.submitCurrent();
    else this.round = { ...this.round, currentInput: value };

    this.notifyChange();
  }

  public submit(): void {
    if (this.round.finished) return;

    this.submitCurrent();

    this.notifyChange();
  }

  public updateSettings(patch: Partial<KanaTyperPreferences>): void {
    const next = readKanaTyperPreferences(patch, this.preferences);
    const keys = Object.keys(next) as (keyof KanaTyperPreferences)[];
    if (keys.every((key) => next[key] === this.preferences[key])) return;

    const shouldReset =
      next.dakuten !== this.preferences.dakuten ||
      next.handakuten !== this.preferences.handakuten ||
      next.enabledKanas !== this.preferences.enabledKanas;
    this.preferences = next;
    if (shouldReset) this.resetRound();

    this.save();

    this.notifyChange();
  }

  public setKanaRow(kanas: readonly string[], isEnabled: boolean): void {
    const enabled = this.preferences.enabledKanas.filter(
      (kana) => !kanas.includes(kana),
    );

    this.updateSettings({
      enabledKanas: isEnabled ? [...enabled, ...kanas] : enabled,
    });
  }

  public resetWeights(): void {
    this.updateSettings({ kanaLikelyhood: {} });
  }

  private resetRound(): void {
    this.cancelScheduledTimer();
    this.round = {
      ...createEmptyRound(),
      kanas: this.generateKanas(0),
      kanasNext: this.generateKanas(ROW_LENGTH),
    };
  }

  private submitCurrent(): void {
    const current = this.round.kanas.find(
      (kana) => kana.idx === this.round.currentIdx,
    );
    if (!current) return;

    const typed = this.round.currentInput.trim().toLowerCase();
    const answered = { ...current, typed, correct: typed === current.expected };
    const baseKana = KanaUtils.fromHandakuten(
      KanaUtils.fromDakuten(current.kana),
    );
    const difference = answered.correct
      ? -this.preferences.kanaLikelyhoodCorrectDecrease
      : this.preferences.kanaLikelyhoodWrongIncrease;
    this.preferences = {
      ...this.preferences,
      kanaLikelyhood: {
        ...this.preferences.kanaLikelyhood,
        [baseKana]:
          (this.preferences.kanaLikelyhood[baseKana] || 0) + difference,
      },
    };

    const completedRow = this.round.kanas.map((kana) =>
      kana.idx === answered.idx ? answered : kana,
    );
    const shouldAdvance =
      current.idx === completedRow[completedRow.length - 1]?.idx;
    this.round = {
      ...this.round,
      currentInput: "",
      currentIdx: current.idx + 1,
      allTypedKanas: [...this.round.allTypedKanas, answered],
      kanasPrev: shouldAdvance ? completedRow : this.round.kanasPrev,
      kanas: shouldAdvance ? this.round.kanasNext : completedRow,
      kanasNext: shouldAdvance
        ? this.generateKanas(current.idx + 1 + ROW_LENGTH)
        : this.round.kanasNext,
    };

    this.save();
  }

  private tick(): void {
    if (!this.round.timer) return;

    const remaining =
      this.preferences.timeLimitMs -
      (this.environment.nowMs() - this.round.timer.startedAtMs);
    if (remaining <= 0) {
      this.cancelScheduledTimer();
      this.round = { ...this.round, timer: undefined, finished: true };
    } else {
      this.round = {
        ...this.round,
        timer: { ...this.round.timer, timeLeftMs: remaining },
      };
    }

    this.notifyChange();
  }

  private cancelScheduledTimer(): void {
    this.cancelTimer?.();
    this.cancelTimer = undefined;
  }

  private generateKanas(startingIdx: number): TypedKana[] {
    const minimum = this.preferences.enabledKanas.reduce(
      (result, kana) =>
        Math.min(result, this.preferences.kanaLikelyhood[kana] || 0),
      0,
    );
    // Equivalent to the legacy repeated-character pool, without allocating from stored weights.
    const weighted = this.preferences.enabledKanas.map((kana) => ({
      kana,
      count: Math.floor((this.preferences.kanaLikelyhood[kana] || 1) - minimum),
    }));
    const total = weighted.reduce((sum, entry) => sum + entry.count, 0);

    return Array.from({ length: ROW_LENGTH }, (_, index) => {
      let draw = Math.floor(
        this.environment.random() * (total || weighted.length),
      );
      const candidate = total
        ? weighted.find((entry) => {
            draw -= entry.count;

            return draw < 0;
          })!.kana
        : weighted[draw]!.kana;
      const variants = [candidate];
      if (this.preferences.dakuten)
        variants.push(KanaUtils.toDakuten(candidate));
      if (this.preferences.handakuten)
        variants.push(KanaUtils.toHandakuten(candidate));

      const kana =
        variants[Math.floor(this.environment.random() * variants.length)]!;
      const expected = KanaUtils.toRomaji(kana);
      const split = Math.ceil(expected.length / 2);

      return {
        idx: startingIdx + index,
        kana,
        expected,
        hints:
          expected.length === 1
            ? [expected]
            : [expected.slice(0, split), expected.slice(split)],
      };
    });
  }

  private save(): void {
    try {
      if (this.preferences.saveInLocalStorage)
        this.environment.storage.setItem(
          STORAGE_KEY,
          JSON.stringify(this.preferences),
        );
      else this.environment.storage.removeItem(STORAGE_KEY);
    } catch {
      // Preferences and learning still work in memory when storage access fails.
    }
  }
}

function createEmptyRound(): KanaTyperRound {
  return {
    currentIdx: 0,
    currentInput: "",
    kanasPrev: [],
    kanas: [],
    kanasNext: [],
    allTypedKanas: [],
    finished: false,
  };
}
