import type {
  BrowserEventType,
  HistoryLike,
  WindowLike,
} from "./BrowserEnvironment";

export interface WindowFake extends WindowLike {
  readonly history: HistoryLike & {
    readonly length: number;
    back(): void;
    forward(): void;
  };
  dispatch(type: BrowserEventType): void;
  resizeTo(width: number): void;
  getListenerCount(): number;
}

// Deterministic same-document history/events, not a browser layout or network emulator.
export function createWindowFake(
  pathname = "/playground/",
  initialState: unknown = null,
): WindowFake {
  let url = new URL(pathname, "https://example.test");
  const entries = [{ url: url.href, state: structuredClone(initialState) }];
  let index = 0;
  let scrollTop = 0;
  let innerWidth = 1024;
  const listeners = new Map<BrowserEventType, Set<() => void>>();
  const dispatch = (type: BrowserEventType) => {
    for (const listener of [...(listeners.get(type) ?? [])]) listener();
  };
  const traverse = (delta: number) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= entries.length) return;

    const previousHash = url.hash;
    index = nextIndex;
    url = new URL(entries[index].url);
    dispatch("popstate");
    if (url.hash !== previousHash) dispatch("hashchange");
  };

  return {
    get location() {
      return url;
    },
    history: {
      get state() {
        return entries[index].state;
      },
      get length() {
        return entries.length;
      },
      scrollRestoration: "auto",
      pushState(data, _unused, nextUrl) {
        url = new URL(nextUrl?.toString() ?? url.href, url);
        entries.splice(index + 1);
        entries.push({ url: url.href, state: structuredClone(data) });
        index++;
      },
      replaceState(data, _unused, nextUrl) {
        url = new URL(nextUrl?.toString() ?? url.href, url);
        entries[index] = { url: url.href, state: structuredClone(data) };
      },
      back: () => traverse(-1),
      forward: () => traverse(1),
    },
    document: { getElementById: () => null },
    get innerWidth() {
      return innerWidth;
    },
    resizeTo(width) {
      innerWidth = width;
      dispatch("resize");
    },
    get scrollY() {
      return scrollTop;
    },
    scrollTo(_x, y) {
      scrollTop = y;
      dispatch("scroll");
    },
    addEventListener(type, listener) {
      let group = listeners.get(type);
      if (!group) {
        group = new Set();
        listeners.set(type, group);
      }
      group.add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    dispatch,
    getListenerCount: () =>
      [...listeners.values()].reduce((total, group) => total + group.size, 0),
  };
}
