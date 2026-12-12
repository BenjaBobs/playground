export interface MediaQueryWindow {
  matchMedia(query: string): MediaQueryListLike;
}

export interface MediaQueryListLike {
  readonly matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

export interface MediaQueryStore {
  getSnapshot(): boolean;
  subscribe(listener: () => void): () => void;
}

/** One native listener per subscribed query, scoped to an application's window. */
export class MediaQueries {
  private readonly queries = new Map<string, QueryEntry>();
  private disposed = false;

  constructor(private readonly browser: MediaQueryWindow) {}

  public get(query: string): MediaQueryStore {
    if (this.disposed) throw new Error("Media queries are disposed");

    let entry = this.queries.get(query);
    if (!entry) {
      entry = createQueryEntry(this.browser.matchMedia(query));
      this.queries.set(query, entry);
    }

    return entry.store;
  }

  public dispose(): void {
    if (this.disposed) return;

    this.disposed = true;
    for (const entry of this.queries.values()) entry.dispose();
    this.queries.clear();
  }
}

function createQueryEntry(media: MediaQueryListLike): QueryEntry {
  const listeners = new Set<() => void>();
  let disposed = false;
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };

  return {
    store: {
      getSnapshot: () => media.matches,
      subscribe(listener) {
        if (disposed) throw new Error("Media query is disposed");

        // Distinct subscriptions may legitimately use the same callback.
        const notifySubscriber = () => listener();
        if (!listeners.size) media.addEventListener("change", notify);
        listeners.add(notifySubscriber);

        return () => {
          if (!listeners.delete(notifySubscriber)) return;
          if (!listeners.size) media.removeEventListener("change", notify);
        };
      },
    },
    dispose() {
      if (disposed) return;

      disposed = true;
      if (listeners.size) media.removeEventListener("change", notify);
      listeners.clear();
    },
  };
}

type QueryEntry = {
  store: MediaQueryStore;
  dispose(): void;
};
