/** Runtime capabilities supplied at application initialization, never discovered by a feature. */
export abstract class RuntimeEnvironment {
  abstract readonly storage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
  abstract nowMs(): number;
  abstract random(): number;
  /** Standalone callback creating fresh IDs without collisions across app remounts. */
  abstract readonly createId: () => string;
  /** Runs the callback every intervalMs. Returns an idempotent function that cancels the interval. */
  abstract repeat(callback: () => void, intervalMs: number): () => void;
}
