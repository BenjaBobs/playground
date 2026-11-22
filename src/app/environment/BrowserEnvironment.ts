export class BrowserEnvironment {
  constructor(public readonly window: WindowLike) {}
}

export interface WindowLike {
  readonly location: LocationLike;
  readonly history: HistoryLike;
  readonly scrollY: number;
  scrollTo(x: number, y: number): void;
  addEventListener(
    type: "popstate" | "scroll",
    listener: () => void,
    options?: { passive?: boolean; capture?: boolean },
  ): void;
  removeEventListener(
    type: "popstate" | "scroll",
    listener: () => void,
    options?: { capture?: boolean },
  ): void;
}

export interface LocationLike {
  readonly origin: string;
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

export interface HistoryLike {
  pushState(data: unknown, unused: string, url?: string | URL | null): void;
  replaceState(data: unknown, unused: string, url?: string | URL | null): void;
}
