import type { MediaQueryWindow } from "@src/common/responsive/MediaQueries";

export class BrowserEnvironment {
  constructor(public readonly window: WindowLike) {}
}

export type BrowserEventType = "popstate" | "hashchange" | "scroll" | "resize";

export interface WindowLike extends MediaQueryWindow {
  readonly location: LocationLike;
  readonly history: HistoryLike;
  readonly document: {
    getElementById(id: string): { scrollIntoView(): void } | null;
  };
  readonly scrollY: number;
  readonly innerWidth: number;
  scrollTo(x: number, y: number): void;
  addEventListener(
    type: BrowserEventType,
    listener: () => void,
    options?: { passive?: boolean; capture?: boolean },
  ): void;
  removeEventListener(
    type: BrowserEventType,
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
  readonly state: unknown;
  scrollRestoration: "auto" | "manual";
  pushState(data: unknown, unused: string, url?: string | URL | null): void;
  replaceState(data: unknown, unused: string, url?: string | URL | null): void;
}
