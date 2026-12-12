import { Window } from "happy-dom";
import { act } from "react";
import type { Root } from "react-dom/client";
import { TestClient } from "./TestClient.testing";

type TestBody<Args extends unknown[] = []> = (
  client: TestClient,
  ...args: Args
) => void | Promise<void>;

/** Defer window creation until the runner invokes the test, not during discovery. */
export function withTestClient<Args extends unknown[]>(run: TestBody<Args>) {
  return (...args: Args) => runWithReactDom((client) => run(client, ...args));
}

/** Owns a test root and temporary browser globals. Calls must be sequential, not nested. */
export async function runWithReactDom(run: TestBody): Promise<void> {
  const window = new Window({ url: "http://localhost/" });
  const document = window.document as unknown as Document;
  // Happy DOM lacks the Popover API. Model visibility only; top-layer layout,
  // focus and native dismissal are verified in the browser workbench.
  const prototype = window.HTMLElement.prototype;
  const installPopoverStub = !("showPopover" in prototype);
  if (installPopoverStub)
    Object.assign(prototype, {
      showPopover(this: HTMLElement) {
        this.style.display = "block";
      },
      hidePopover(this: HTMLElement) {
        this.style.display = "none";
      },
    });
  const container = document.createElement("div");
  document.body.append(container);

  const globals = { window, document, IS_REACT_ACT_ENVIRONMENT: true };
  const previousGlobalDescriptors = Object.keys(globals).map((key) => ({
    key,
    descriptor: Object.getOwnPropertyDescriptor(globalThis, key),
  }));

  let root: Root | undefined;
  const unmount = async () => {
    const currentRoot = root;
    if (!currentRoot) return;

    root = undefined;
    await act(async () => currentRoot.unmount());
  };

  try {
    for (const [key, value] of Object.entries(globals))
      Object.defineProperty(globalThis, key, { configurable: true, value });

    // React DOM probes event support during module initialization. Load it only
    // after a DOM exists so native input/change events follow the browser path.
    const { createRoot } = await import("react-dom/client");
    const clientRoot = createRoot(container);
    root = clientRoot;
    await run(
      new TestClient(
        container,
        async (tree) => {
          await act(async () => clientRoot.render(tree));
        },
        unmount,
      ),
    );
  } finally {
    try {
      await unmount();
    } finally {
      try {
        if (installPopoverStub) {
          Reflect.deleteProperty(prototype, "showPopover");
          Reflect.deleteProperty(prototype, "hidePopover");
        }
        await window.happyDOM.close();
      } finally {
        for (const entry of previousGlobalDescriptors)
          if (entry.descriptor)
            Object.defineProperty(globalThis, entry.key, entry.descriptor);
          else Reflect.deleteProperty(globalThis, entry.key);
      }
    }
  }
}
