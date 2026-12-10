import type { WindowLike } from "../../app/environment/BrowserEnvironment";
import { NotifyingClass } from "../../utils/NotifyingClass";

const HISTORY_METADATA_KEY = "__playgroundNavigation";
const HISTORY_METADATA_OWNER = "playground/router";

export type NavigationKind = "initial" | "push" | "replace" | "traverse";

export type NavigationSnapshot = Readonly<{
  entryId: string;
  kind: NavigationKind;
  url: string;
  previousEntryId: string | null;
  previousScrollTop: number;
}>;

export class AddressBar extends NotifyingClass {
  private __navigation: NavigationSnapshot;
  private isDisposed = false;
  private readonly scrollCleanups = new Set<() => void>();
  private releaseScrollOwnership: (() => void) | undefined;

  constructor(
    private readonly window: WindowLike,
    private readonly createEntryId: () => string,
  ) {
    super();

    this.__navigation = Object.freeze({
      entryId: this.ensureEntryId(),
      kind: "initial",
      url: this.getUrl().href,
      previousEntryId: null,
      previousScrollTop: 0,
    });

    window.addEventListener("popstate", this.synchronizeHistoryNavigation);
    window.addEventListener("hashchange", this.synchronizeFragmentNavigation);
  }

  public get origin(): string {
    return this.window.location.origin;
  }

  public get path(): string {
    return this.window.location.pathname;
  }

  public get hash(): string {
    return this.window.location.hash;
  }

  public get scrollTop(): number {
    return this.window.scrollY;
  }

  public __getNavigation(): NavigationSnapshot {
    return this.__navigation;
  }

  public getUrl(): URL {
    const location = this.window.location;

    return new URL(
      location.origin + location.pathname + location.search + location.hash,
    );
  }

  public getOriginAndPath(): string {
    return this.origin + this.path;
  }

  public getSearch(): string {
    return this.window.location.search;
  }

  public getQueryParam(name: string): string | null {
    return this.getUrl().searchParams.get(name);
  }

  public setUrl(value: string, mode: "push" | "replace" = "push"): void {
    this.assertOpen();

    const nextUrl = new URL(value, this.getUrl());
    if (nextUrl.origin !== this.origin)
      throw new Error("AddressBar navigation must remain on the same origin");

    if (nextUrl.href === this.__navigation.url) return;

    const previousScrollTop = this.scrollTop;
    const entryId =
      mode === "replace" ? this.__navigation.entryId : this.createEntryId();
    const state = this.withEntryId(this.window.history.state, entryId);

    if (mode === "push") this.window.history.pushState(state, "", nextUrl.href);
    else this.window.history.replaceState(state, "", nextUrl.href);

    this.publishNavigation(entryId, mode, previousScrollTop);
  }

  public setPath(path: string, mode: "push" | "replace" = "push"): void {
    const url = this.getUrl();
    url.pathname = path;

    this.setUrl(url.href, mode);
  }

  public setSearch(search?: string, mode: "push" | "replace" = "push"): void {
    const url = this.getUrl();
    url.search = search ?? "";

    this.setUrl(url.href, mode);
  }

  public setQueryParam(
    name: string,
    value?: string,
    mode: "push" | "replace" = "push",
  ): void {
    const url = this.getUrl();
    if (value == null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);

    this.setUrl(url.href, mode);
  }

  public navigate(path: string): void {
    this.setPath(path);
  }

  public scrollTo(top: number): void {
    this.assertOpen();

    this.window.scrollTo(0, top);
  }

  public scrollToFragment(): boolean {
    this.assertOpen();

    let id: string;
    try {
      id = decodeURIComponent(this.hash.slice(1));
    } catch {
      return false;
    }

    const target = id ? this.window.document.getElementById(id) : null;
    if (!target) return false;

    target.scrollIntoView();

    return true;
  }

  public onScroll(recordPosition: () => void): () => void {
    this.assertOpen();

    this.window.addEventListener("scroll", recordPosition, { passive: true });

    const unsubscribe = () => {
      if (!this.scrollCleanups.delete(unsubscribe)) return;

      this.window.removeEventListener("scroll", recordPosition);
    };

    this.scrollCleanups.add(unsubscribe);

    return unsubscribe;
  }

  public claimScrollRestoration(): () => void {
    this.assertOpen();

    if (this.releaseScrollOwnership)
      throw new Error("Scroll restoration already has an owner");

    const previousMode = this.window.history.scrollRestoration;
    this.window.history.scrollRestoration = "manual";

    const release = () => {
      if (this.releaseScrollOwnership !== release) return;

      this.releaseScrollOwnership = undefined;
      this.window.history.scrollRestoration = previousMode;
    };

    this.releaseScrollOwnership = release;

    return release;
  }

  public dispose(): void {
    if (this.isDisposed) return;

    this.isDisposed = true;
    this.window.removeEventListener(
      "popstate",
      this.synchronizeHistoryNavigation,
    );
    this.window.removeEventListener(
      "hashchange",
      this.synchronizeFragmentNavigation,
    );
    for (const cleanup of [...this.scrollCleanups]) cleanup();
    this.releaseScrollOwnership?.();
  }

  private readonly synchronizeHistoryNavigation = () =>
    this.synchronizeLocation("traverse");
  private readonly synchronizeFragmentNavigation = () =>
    this.synchronizeLocation("push");

  private synchronizeLocation(kind: "push" | "traverse"): void {
    if (this.isDisposed) return;

    const entryId = this.ensureEntryId();

    if (this.releaseScrollOwnership)
      this.window.history.scrollRestoration = "manual";

    if (
      entryId === this.__navigation.entryId &&
      this.getUrl().href === this.__navigation.url
    )
      return;

    this.publishNavigation(entryId, kind, this.scrollTop);
  }

  private publishNavigation(
    entryId: string,
    kind: NavigationKind,
    previousScrollTop: number,
  ): void {
    this.__navigation = Object.freeze({
      entryId,
      kind,
      url: this.getUrl().href,
      previousEntryId: this.__navigation.entryId,
      previousScrollTop,
    });
    this.notifyChange();
  }

  private ensureEntryId(): string {
    const metadata = readHistoryMetadata(this.window.history.state);
    if (metadata) return metadata.entryId;

    const entryId = this.createEntryId();
    this.window.history.replaceState(
      this.withEntryId(this.window.history.state, entryId),
      "",
    );

    return entryId;
  }

  private withEntryId(
    state: unknown,
    entryId: string,
  ): Record<string, unknown> {
    const previous = readHistoryMetadata(state);
    const metadata: HistoryMetadata = {
      owner: HISTORY_METADATA_OWNER,
      entryId,
      ...(previous && "applicationState" in previous
        ? { applicationState: previous.applicationState }
        : {}),
    };
    if (isPlainRecord(state))
      return { ...state, [HISTORY_METADATA_KEY]: metadata };

    return {
      [HISTORY_METADATA_KEY]: { ...metadata, applicationState: state },
    };
  }

  private assertOpen(): void {
    if (this.isDisposed) throw new Error("AddressBar is disposed");
  }
}

type HistoryMetadata = {
  owner: typeof HISTORY_METADATA_OWNER;
  entryId: string;
  applicationState?: unknown;
};

function readHistoryMetadata(state: unknown): HistoryMetadata | undefined {
  if (
    !isPlainRecord(state) ||
    !Object.prototype.hasOwnProperty.call(state, HISTORY_METADATA_KEY)
  )
    return undefined;

  const value: unknown = state[HISTORY_METADATA_KEY];
  if (
    !isPlainRecord(value) ||
    value.owner !== HISTORY_METADATA_OWNER ||
    typeof value.entryId !== "string"
  )
    throw new Error("Reserved routing history metadata namespace collision");

  return value as HistoryMetadata;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}
