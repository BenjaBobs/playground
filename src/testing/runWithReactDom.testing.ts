import { Window } from "happy-dom";
import { act, type ReactNode } from "react";
import type { Root } from "react-dom/client";

export type ReactDomTestClient = {
  readonly container: HTMLDivElement;
  render: (tree: ReactNode) => void;
  unmount: () => void;
  getText: () => string | null;
};

/** Owns a test root and temporary browser globals. Calls must be sequential, not nested. */
export async function runWithReactDom(
  run: (client: ReactDomTestClient) => void | Promise<void>,
): Promise<void> {
  const window = new Window({ url: "http://localhost/" });
  const document = window.document as unknown as Document;
  const container = document.createElement("div");
  document.body.append(container);

  const globals = { window, document, IS_REACT_ACT_ENVIRONMENT: true };
  const previousGlobalDescriptors = Object.keys(globals).map((key) => ({
    key,
    descriptor: Object.getOwnPropertyDescriptor(globalThis, key),
  }));

  let root: Root | undefined;
  const unmount = () => {
    const currentRoot = root;
    if (!currentRoot) return;

    root = undefined;
    act(() => currentRoot.unmount());
  };

  try {
    for (const [key, value] of Object.entries(globals))
      Object.defineProperty(globalThis, key, { configurable: true, value });

    // React DOM probes event support during module initialization. Load it only
    // after a DOM exists so native input/change events follow the browser path.
    const { createRoot } = await import("react-dom/client");
    const clientRoot = createRoot(container);
    root = clientRoot;
    await run({
      container,
      render: (tree) => {
        act(() => clientRoot.render(tree));
      },
      unmount,
      getText: () => container.textContent,
    });
  } finally {
    try {
      unmount();
    } finally {
      try {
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
