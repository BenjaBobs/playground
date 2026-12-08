/** Runtime capabilities supplied at application initialization, never discovered by a feature. */
export interface RuntimeEnvironment {
  readonly storage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
  nowMs(): number;
  random(): number;
  /** Runs the callback every intervalMs. Returns an idempotent function that cancels the interval. */
  repeat(callback: () => void, intervalMs: number): () => void;
}
