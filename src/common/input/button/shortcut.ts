import { createElement, useEffect, useEffectEvent } from "react";
import type { Behavior, Surface } from "./behaviorHost";

export function shortcut(keys: string): Behavior {
  const parts = keys
    .toLowerCase()
    .split("+")
    .map((part) => part.trim());
  const key = parts.pop();
  const modifiers = ["ctrl", "alt", "shift", "meta"];
  if (
    !key ||
    modifiers.includes(key) ||
    parts.some((part) => !modifiers.includes(part)) ||
    new Set(parts).size !== parts.length
  )
    throw new Error("Invalid shortcut: " + keys);

  const gesture = [
    ...modifiers.filter((part) => parts.includes(part)),
    key,
  ].join("+");

  return {
    claim: "activator",
    key: "shortcut:" + gesture,
    render: (anchor, activate) =>
      createElement(Shortcut, { anchor, activate, gesture }),
  };
}

function Shortcut(props: {
  anchor: Surface["anchor"];
  activate: () => void;
  gesture: string;
}) {
  const request = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.isComposing) return;

    const button = props.anchor.current;
    if (
      !button ||
      button.matches(":disabled") ||
      button.closest("[inert],[hidden]")
    )
      return;

    const target = event.target as HTMLElement;
    if (target.isContentEditable || target.closest?.("input,textarea,select"))
      return;

    // A real key event originates in the active modal, even when another
    // dialog beneath it also matches :modal.
    const scope = target.closest?.(":modal");
    if (
      scope
        ? button.closest(":modal") !== scope
        : button.ownerDocument.querySelector(":modal")
    )
      return;

    const gesture = [
      event.ctrlKey && "ctrl",
      event.altKey && "alt",
      event.shiftKey && "shift",
      event.metaKey && "meta",
      event.key.toLowerCase(),
    ]
      .filter(Boolean)
      .join("+");
    if (gesture !== props.gesture) return;

    event.preventDefault();
    props.activate();
  });

  useEffect(() => {
    const document = props.anchor.current!.ownerDocument;
    document.addEventListener("keydown", request);

    return () => document.removeEventListener("keydown", request);
  }, [props.anchor]);

  return null;
}
