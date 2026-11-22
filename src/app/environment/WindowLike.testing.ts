import type { WindowLike } from "./BrowserEnvironment";

// A fresh structural fixture, not a history/event emulator.
export function createWindowFake(pathname = "/playground/"): WindowLike {
  return {
    location: {
      origin: "https://example.test",
      pathname,
      search: "",
      hash: "",
    },
    history: {
      pushState() {},
      replaceState() {},
    },
    scrollY: 0,
    scrollTo() {},
    addEventListener() {},
    removeEventListener() {},
  };
}
