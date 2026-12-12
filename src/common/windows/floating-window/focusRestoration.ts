// Both focus() and dialog.close() dispatch focus synchronously. Mark only
// the restoration itself, never a future user-initiated focus.
let restoring: HTMLElement | null = null;

export function isRestoringFocus(target: EventTarget | null) {
  return target !== null && target === restoring;
}

export function restoreFocus(
  target: HTMLElement | null,
  dialog?: HTMLDialogElement,
) {
  const previous = restoring;
  restoring = target;
  try {
    dialog?.close();
    target?.focus();
  } finally {
    restoring = previous;
  }
}
