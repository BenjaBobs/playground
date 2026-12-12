import { fireEvent, within } from "@testing-library/dom";
import { act, type ReactNode } from "react";

type Text = string | RegExp;
export type Selector =
  | Text
  | { text: Text }
  | { role: string; name?: Text }
  | { label: Text }
  | { placeholder: Text }
  | { testId: Text }
  | { css: string };

export class TestScope {
  constructor(
    private readonly body: HTMLElement,
    private readonly scopes: Selector[] = [],
  ) {}

  // Keep the selector path, not DOM nodes: a render can replace the entire
  // subtree, and a scope being waited for may not exist yet.
  within(selector: Selector) {
    return new TestScope(this.body, [...this.scopes, selector]);
  }

  getElement(selector?: Selector): HTMLElement {
    const element =
      selector === undefined ? this.getScope() : this.findOne(selector);
    if (!element) throw new Error(`No match for ${this.describe(selector)}`);

    return element;
  }

  getText(selector?: Selector) {
    return this.getElement(selector).textContent;
  }

  getValue(selector: Selector) {
    const element = this.getElement(selector);
    if (!(
      element instanceof window.HTMLInputElement ||
      element instanceof window.HTMLTextAreaElement ||
      element instanceof window.HTMLSelectElement
    ))
      throw new Error(`No value on ${this.describe(selector)}`);

    return element.value;
  }

  isChecked(selector: Selector) {
    const input = this.getElement(selector);
    if (
      !(input instanceof window.HTMLInputElement) ||
      !["checkbox", "radio"].includes(input.type)
    )
      throw new Error(`Expected checkbox or radio: ${this.describe(selector)}`);

    return input.checked;
  }

  // Absence is expected during transitions. Ambiguity is a test error even
  // during a wait; only count() accepts several targets.
  exists(selector: Selector) {
    return !!this.findOne(selector);
  }

  count(selector: Selector) {
    const scope = this.getScope();

    return scope ? findAll(scope, selector).length : 0;
  }

  /** Wrap external changes (e.g. advancing a fixture clock) so React commits
   * their effects before the next assertion. Client actions already do this. */
  async update(action: () => void | Promise<void>) {
    await act(async () => {
      await action();
    });
  }

  async click(selector: Selector) {
    await this.update(() => this.getElement(selector).click());
  }

  async focus(selector: Selector) {
    await this.update(() => this.getElement(selector).focus());
  }

  async fill(selector: Selector, value: string) {
    await this.update(() => {
      const field = this.getElement(selector);
      if (!(
        field instanceof window.HTMLInputElement ||
        field instanceof window.HTMLTextAreaElement
      ))
        throw new Error(
          `Expected input or textarea: ${this.describe(selector)}`,
        );

      // Assigning field.value directly also updates React's value tracker,
      // so React can miss the change. fireEvent uses the native setter instead.
      fireEvent.input(field, { target: { value } });
    });
  }

  async keyboard(selector: Selector, key: string) {
    await this.update(() => {
      fireEvent.keyDown(this.getElement(selector), { key });
    });
  }

  async hover(selector: Selector) {
    await this.update(() => {
      fireEvent.pointerOver(this.getElement(selector), {
        pointerType: "mouse",
      });
    });
  }

  async dispatch(selector: Selector, event: Event) {
    await this.update(() => {
      this.getElement(selector).dispatchEvent(event);
    });
  }

  waitFor(selector: Selector, timeoutMs = 1000) {
    return this.waitForPresence(selector, true, timeoutMs);
  }

  waitForAbsent(selector: Selector, timeoutMs = 1000) {
    return this.waitForPresence(selector, false, timeoutMs);
  }

  private async waitForPresence(
    selector: Selector,
    present: boolean,
    timeoutMs: number,
  ) {
    const deadline = performance.now() + timeoutMs;
    while (this.exists(selector) !== present) {
      if (performance.now() >= deadline)
        throw new Error(
          `Timed out waiting for ${this.describe(selector)} to ${present ? "appear" : "disappear"}`,
        );

      // One act per interval: a single act around the loop could defer the
      // very commit we're waiting for. Never advance the app's injected clock.
      await this.update(
        () => new Promise<void>((resolve) => setTimeout(resolve, 10)),
      );
    }
  }

  private getScope(): HTMLElement | undefined {
    let scope = this.body;
    for (const selector of this.scopes) {
      const match = getSingle(scope, selector);
      if (!match) return undefined;

      scope = match;
    }

    return scope;
  }

  private findOne(selector: Selector) {
    const scope = this.getScope();

    return scope && getSingle(scope, selector);
  }

  private describe(selector?: Selector) {
    const path =
      selector === undefined ? this.scopes : [...this.scopes, selector];

    return path.map(describe).join(" > ");
  }
}

export class TestClient extends TestScope {
  constructor(
    readonly container: HTMLDivElement,
    readonly render: (tree: ReactNode) => Promise<void>,
    readonly unmount: () => Promise<void>,
  ) {
    // Each test owns a fresh document. A shared screen can bind to the wrong
    // window, while the React root alone would miss portals mounted beside it.
    super(container.ownerDocument.body);
  }
}

function getSingle(
  scope: HTMLElement,
  selector: Selector,
): HTMLElement | undefined {
  const matches = findAll(scope, selector);
  if (matches.length > 1)
    throw new Error(
      `Found ${matches.length} matches for ${describe(selector)}. Narrow the selector or use within().\n${matches
        .slice(0, 3)
        .map((element) => element.outerHTML.slice(0, 160))
        .join("\n")}`,
    );

  return matches[0];
}

function findAll(scope: HTMLElement, selector: Selector) {
  const queries = within(scope);
  if (typeof selector === "string" || selector instanceof RegExp)
    return queries.queryAllByText(selector);
  if ("text" in selector) return queries.queryAllByText(selector.text);
  if ("role" in selector)
    return queries.queryAllByRole(selector.role, { name: selector.name });
  if ("label" in selector) return queries.queryAllByLabelText(selector.label);
  if ("placeholder" in selector)
    return queries.queryAllByPlaceholderText(selector.placeholder);
  if ("testId" in selector) return queries.queryAllByTestId(selector.testId);

  return [...scope.querySelectorAll<HTMLElement>(selector.css)];
}

function describe(selector: Selector) {
  return JSON.stringify(selector, (_, value) =>
    value instanceof RegExp ? String(value) : value,
  );
}
