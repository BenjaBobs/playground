export type DismissReason = "escape" | "outside-press" | "focus-leave";

const stacks = new WeakMap<Document, WindowEntry[]>();

export function registerWindow(
  element: HTMLElement,
  anchor: HTMLElement | null | undefined,
  dismiss: (reason: DismissReason) => boolean,
) {
  const document = element.ownerDocument;
  const stack = stacks.get(document) ?? [];
  const entry = { element, anchor, dismiss };
  // Children can mount before their parent layout effect.
  const child = stack.findIndex((item) => element.contains(item.element));
  stack.splice(child < 0 ? stack.length : child, 0, entry);

  if (!stacks.has(document)) {
    stacks.set(document, stack);
    document.addEventListener("keydown", escape, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
  }

  return () => {
    stack.splice(stack.indexOf(entry), 1);
    if (stack.length) return;

    stacks.delete(document);
    document.removeEventListener("keydown", escape, true);
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("focusin", outside, true);
  };
}

function escape(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const stack = stacks.get(event.currentTarget as Document)!;
  if (!stack[stack.length - 1].dismiss("escape")) return;
  event.preventDefault();
  event.stopPropagation();
}

function outside(event: Event) {
  const stack = stacks.get(event.currentTarget as Document)!;
  const target = event.target as Node;
  for (const entry of [...stack].reverse()) {
    if (entry.element.contains(target) || entry.anchor?.contains(target)) break;
    entry.dismiss(event.type === "focusin" ? "focus-leave" : "outside-press");
  }
}

interface WindowEntry {
  element: HTMLElement;
  anchor?: HTMLElement | null;
  dismiss: (reason: DismissReason) => boolean;
}
