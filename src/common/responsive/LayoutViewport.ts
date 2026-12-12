import { MediaQueries } from "./MediaQueries";

export const layoutBreakpoints = {
  md: "(min-width: 48rem)",
  lg: "(min-width: 64rem)",
} as const;

export class LayoutViewport {
  private cleanups: (() => void)[] = [];

  constructor(
    private readonly queries: MediaQueries,
    private readonly classes: Pick<DOMTokenList, "toggle" | "remove">,
  ) {}

  /** Call before rendering, not from a React effect. Safe to initialize twice. */
  public initialize(): void {
    if (this.cleanups.length) return;

    for (const breakpoint of ["md", "lg"] as const) {
      const store = this.queries.get(layoutBreakpoints[breakpoint]);
      const update = () =>
        this.classes.toggle(`layout-${breakpoint}`, store.getSnapshot());
      this.cleanups.push(store.subscribe(update));
      update();
    }
  }

  public dispose(): void {
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups = [];
    this.classes.remove("layout-md", "layout-lg");
  }
}
