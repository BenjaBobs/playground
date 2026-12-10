import type { RuntimeEnvironment } from "./RuntimeEnvironment";

export function createRuntimeFake(random: () => number = () => 0.5) {
  let now = 0;
  let nextId = 0;
  let nextEntryId = 0;
  const intervals = new Map<
    number,
    { callback: () => void; period: number; nextAt: number }
  >();
  const storedValues = new Map<string, string>();
  const storageOperations: {
    kind: "read" | "write" | "remove";
    key: string;
  }[] = [];
  const runtime = {
    storage: {
      getItem(key) {
        storageOperations.push({ kind: "read", key });

        return storedValues.get(key) ?? null;
      },
      setItem(key, value) {
        storageOperations.push({ kind: "write", key });
        storedValues.set(key, value);
      },
      removeItem(key) {
        storageOperations.push({ kind: "remove", key });
        storedValues.delete(key);
      },
    },
    nowMs: () => now,
    random,
    createId: () => `entry-${++nextEntryId}`,
    repeat(callback, period) {
      const id = nextId++;
      intervals.set(id, { callback, period, nextAt: now + period });

      return () => {
        intervals.delete(id);
      };
    },
  } satisfies RuntimeEnvironment;

  return {
    ...runtime,
    storedValues,
    storageOperations,
    get pendingTimerCount() {
      return intervals.size;
    },
    advanceBy(durationMs: number) {
      const target = now + durationMs;
      while (true) {
        const next = [...intervals.values()]
          .filter((interval) => interval.nextAt <= target)
          .sort((a, b) => a.nextAt - b.nextAt)[0];
        if (!next) break;

        now = next.nextAt;
        next.nextAt += next.period;
        next.callback();
      }
      now = target;
    },
  };
}
